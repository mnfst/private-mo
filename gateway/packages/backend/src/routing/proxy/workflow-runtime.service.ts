import { Injectable, Logger } from '@nestjs/common';
import type { IncomingHttpHeaders } from 'http';
import {
  DEFAULT_RESPONSE_MODE,
  type ModelRoute,
  type WorkflowDefinition,
  type WorkflowRunResult,
} from 'manifest-shared';
import type { ResolveResponse } from '../dto/resolve-response';
import { WorkflowService } from '../workflow/workflow.service';
import { WorkflowRunService } from '../workflow/workflow-run.service';
import { runWorkflow, type RoutedClassifierNode } from '../workflow/workflow-engine';
import { buildWorkflowInput } from '../workflow/workflow-request';
import { buildClassifierRequest, scoreFromChatCompletion } from '../workflow/shieldstral';
import { ProxyFallbackService, normalizeProviderModel } from './proxy-fallback.service';
import type { ResolveChatBody } from './proxy-types';

/**
 * Upper bound of one classifier call. It is deliberately not the step's own
 * timeout: when the engine stops waiting, the call keeps running so a cold
 * classifier (a scale-to-zero instance) finishes starting in the background.
 */
export const CLASSIFIER_SAFETY_TIMEOUT_MS = 5 * 60_000;

/** A workflow walk that ended without a model: a Manifest bug or a broken config. */
export class WorkflowRoutingError extends Error {
  constructor(reason: string) {
    super(`The workflow could not pick a model: ${reason}`);
    this.name = 'WorkflowRoutingError';
  }
}

export interface WorkflowContext {
  agentId: string;
  tenantId: string;
  /** Request body the caller sent; its `metadata` is read here. */
  body: Record<string, unknown>;
  /** Chat Completions view of the body, when the caller used another API. */
  chatBody?: Record<string, unknown>;
  headers?: IncomingHttpHeaders | Record<string, unknown>;
}

export interface WorkflowRequestArgs {
  agentId: string;
  tenantId: string;
  body: Record<string, unknown>;
  resolveChatBody?: ResolveChatBody;
  headers?: IncomingHttpHeaders;
  requestId?: string;
}

/** Routing decided by a workflow, in the shape the proxy already forwards. */
export type WorkflowResolvedRouting = ResolveResponse & {
  route: ModelRoute;
  explicit_model_override: true;
};

export interface WorkflowRouting {
  result: WorkflowRunResult;
  resolved: WorkflowResolvedRouting;
}

interface PendingCall {
  startedAt: number;
  timeoutMs: number;
}

function routeKey(route: ModelRoute): string {
  return [route.provider.toLowerCase(), route.authType, route.model].join('\u0000');
}

/**
 * Runs an agent's workflow for the proxy. Lives in the proxy module because
 * the classifier step calls a provider through the regular forwarding path.
 */
@Injectable()
export class WorkflowRuntimeService {
  private readonly logger = new Logger(WorkflowRuntimeService.name);
  /** Classifier calls still in flight, per classifier route. */
  private readonly pending = new Map<string, Set<PendingCall>>();

  constructor(
    private readonly workflows: WorkflowService,
    private readonly runs: WorkflowRunService,
    private readonly fallbackService: ProxyFallbackService,
  ) {}

  /** Walks the workflow for one request. Calls the classifier, never the chosen model. */
  run(definition: WorkflowDefinition, context: WorkflowContext): Promise<WorkflowRunResult> {
    const input = buildWorkflowInput(
      context.body,
      context.chatBody ?? context.body,
      context.headers,
    );
    return runWorkflow(definition, input, (node, message) => this.classify(node, message, context));
  }

  /**
   * The routing of a proxy request, decided by the agent's workflow. Null when
   * the agent has no workflow switched on: the regular routing applies.
   */
  async resolveForRequest(args: WorkflowRequestArgs): Promise<WorkflowRouting | null> {
    const definition = await this.workflows.getActive(args.agentId);
    if (!definition) return null;

    const chatBody = args.resolveChatBody ? await args.resolveChatBody() : undefined;
    const result = await this.run(definition, {
      agentId: args.agentId,
      tenantId: args.tenantId,
      body: args.body,
      chatBody,
      headers: args.headers,
    });
    void this.runs.record(args.tenantId, args.agentId, args.requestId, result);

    if (result.error || !result.route) {
      throw new WorkflowRoutingError(result.error ?? 'the last step has no model.');
    }
    return { result, resolved: this.toResolved(result.route) };
  }

  private toResolved(route: ModelRoute): WorkflowResolvedRouting {
    return {
      tier: 'default',
      route,
      fallback_routes: null,
      response_mode: DEFAULT_RESPONSE_MODE,
      confidence: 1,
      score: 0,
      reason: 'default',
      // Same handling as a model named in the request: no fallback chain and
      // no saved parameter overrides, so the canvas is the whole configuration.
      explicit_model_override: true,
    };
  }

  private async classify(
    node: RoutedClassifierNode,
    message: string,
    context: WorkflowContext,
  ): Promise<{ score: number }> {
    const key = routeKey(node.route);
    // An earlier call that outlived its timeout means the classifier is cold.
    // Do not stack more calls behind it: fail now and let that one warm it up.
    if (this.isWarmingUp(key)) throw new Error('warming_up');

    const call: PendingCall = { startedAt: Date.now(), timeoutMs: node.timeoutMs };
    const calls = this.pending.get(key) ?? new Set<PendingCall>();
    calls.add(call);
    this.pending.set(key, calls);
    try {
      return { score: await this.callClassifier(node, message, context) };
    } finally {
      calls.delete(call);
      if (calls.size === 0) this.pending.delete(key);
    }
  }

  private isWarmingUp(key: string): boolean {
    const now = Date.now();
    for (const call of this.pending.get(key) ?? []) {
      if (now - call.startedAt > call.timeoutMs) return true;
    }
    return false;
  }

  private async callClassifier(
    node: RoutedClassifierNode,
    message: string,
    context: WorkflowContext,
  ): Promise<number> {
    const { agentId, tenantId } = context;
    const { route } = node;
    const credentials = await this.fallbackService.resolveCredentialsForRoute({
      agentId,
      tenantId,
      provider: route.provider,
      authType: route.authType,
      providerKeyLabel: route.keyLabel ?? undefined,
    });
    if (!credentials.ok) throw new Error('no_credentials');

    const model = normalizeProviderModel(route.provider, route.model);
    const forward = await this.fallbackService.tryForwardToProvider({
      provider: route.provider,
      apiKey: credentials.apiKey,
      model,
      body: buildClassifierRequest(model, node.instruction, node.question, message),
      stream: false,
      sessionKey: 'workflow',
      signal: AbortSignal.timeout(CLASSIFIER_SAFETY_TIMEOUT_MS),
      agentId,
      tenantId,
      rawApiKey: credentials.rawApiKey,
      providerKeyLabel: credentials.keyLabel,
      authType: route.authType,
      apiMode: 'chat_completions',
      resourceUrl: credentials.resourceUrl,
      providerRegion: credentials.providerRegion,
      tenantProviderId: credentials.tenantProviderId,
    });
    if (!forward.response.ok) {
      this.logger.warn(
        `Workflow classifier ${route.provider}/${model} answered HTTP ${forward.response.status}`,
      );
      throw new Error(`http_${forward.response.status}`);
    }
    return scoreFromChatCompletion(await this.readJson(forward.response));
  }

  private async readJson(response: Response): Promise<unknown> {
    try {
      return await response.json();
    } catch {
      throw new Error('unreadable');
    }
  }
}
