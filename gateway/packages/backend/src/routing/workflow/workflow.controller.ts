import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Logger,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { WORKFLOW_DEFAULT_QUESTIONS, WORKFLOW_OVERVIEW_RANGES } from 'manifest-shared';
import type {
  ModelRoute,
  WorkflowClassifierNode,
  WorkflowDefinition,
  WorkflowOverview,
  WorkflowOverviewRange,
  WorkflowRunRecord,
  WorkflowRunResult,
  WorkflowState,
  WorkflowTestInput,
} from 'manifest-shared';
import { TenantCtx, TenantContext } from '../../common/decorators/tenant-context.decorator';
import type { Agent } from '../../entities/agent.entity';
import { ResolveAgentService } from '../routing-core/resolve-agent.service';
import { ResolveService } from '../resolve/resolve.service';
import { WorkflowRuntimeService } from '../proxy/workflow-runtime.service';
import { WorkflowService } from './workflow.service';
import { WorkflowRunService } from './workflow-run.service';
import { buildOverview, rangeStart } from './workflow-overview';

interface SaveWorkflowBody {
  definition?: unknown;
  enabled?: boolean;
}

/** Text entries only: anything else in a test payload is ignored. */
function textEntries(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const entries = Object.entries(value).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  );
  return Object.fromEntries(entries);
}

/** Request workflow of an agent: the canvas the dashboard edits (proof of concept). */
@Controller('api/v1/routing')
export class WorkflowController {
  private readonly logger = new Logger(WorkflowController.name);

  constructor(
    private readonly workflowService: WorkflowService,
    private readonly runService: WorkflowRunService,
    private readonly runtime: WorkflowRuntimeService,
    private readonly resolveAgentService: ResolveAgentService,
    private readonly resolveService: ResolveService,
  ) {}

  @Get(':agentName/workflow')
  async get(
    @TenantCtx() ctx: TenantContext,
    @Param('agentName') agentName: string,
  ): Promise<WorkflowState> {
    const agent = await this.resolveAgentService.resolve(ctx.tenantId, agentName);
    return this.workflowService.getState(agent.id, agent.tenant_id, await this.defaultRoute(agent));
  }

  @Put(':agentName/workflow')
  async save(
    @TenantCtx() ctx: TenantContext,
    @Param('agentName') agentName: string,
    @Body() body: SaveWorkflowBody,
  ): Promise<WorkflowState> {
    const enabled = body?.enabled;
    if (enabled !== undefined && typeof enabled !== 'boolean') {
      throw new BadRequestException('enabled must be true or false');
    }
    const agent = await this.resolveAgentService.resolve(ctx.tenantId, agentName);
    return this.workflowService.save(agent.id, agent.tenant_id, body?.definition, enabled);
  }

  /** Walks the workflow for a sample message. Calls the classifier, never the chosen model. */
  @Post(':agentName/workflow/test')
  @HttpCode(200)
  async test(
    @TenantCtx() ctx: TenantContext,
    @Param('agentName') agentName: string,
    @Body() body: WorkflowTestInput,
  ): Promise<WorkflowRunResult> {
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (message === '') throw new BadRequestException('Enter a message to test the workflow with');
    const agent = await this.resolveAgentService.resolve(ctx.tenantId, agentName);
    const definition = await this.testDefinition(agent, body.definition);
    return this.runtime.run(definition, {
      agentId: agent.id,
      tenantId: agent.tenant_id,
      body: {
        messages: [{ role: 'user', content: message }],
        metadata: textEntries(body.metadata),
      },
      headers: textEntries(body.headers),
    });
  }

  @Get(':agentName/workflow/runs')
  async runs(
    @TenantCtx() ctx: TenantContext,
    @Param('agentName') agentName: string,
    @Query('limit') limit?: string,
  ): Promise<WorkflowRunRecord[]> {
    const agent = await this.resolveAgentService.resolve(ctx.tenantId, agentName);
    return this.runService.list(agent.id, limit === undefined ? undefined : Number(limit));
  }

  /** Dashboard Overview: how many requests went private, and why. Never returns message text. */
  @Get(':agentName/workflow/overview')
  async overview(
    @TenantCtx() ctx: TenantContext,
    @Param('agentName') agentName: string,
    @Query('range') range?: string,
  ): Promise<WorkflowOverview> {
    const window: WorkflowOverviewRange = WORKFLOW_OVERVIEW_RANGES.includes(
      range as WorkflowOverviewRange,
    )
      ? (range as WorkflowOverviewRange)
      : '7d';
    const agent = await this.resolveAgentService.resolve(ctx.tenantId, agentName);
    const now = new Date();
    const [runs, stored] = await Promise.all([
      this.runService.since(agent.id, rangeStart(window, now)),
      this.workflowService.getStored(agent.id, agent.tenant_id),
    ]);
    // A harness that never saved a workflow runs the default privacy flow.
    const classifier = stored
      ? ((stored.nodes.find((n) => n.type === 'classifier') as WorkflowClassifierNode | undefined) ??
        null)
      : ({ questions: [...WORKFLOW_DEFAULT_QUESTIONS] } as unknown as WorkflowClassifierNode);
    return buildOverview(runs, window, classifier, now);
  }

  /** A draft sent with the test, else the stored workflow. */
  private async testDefinition(agent: Agent, draft: unknown): Promise<WorkflowDefinition> {
    if (draft !== undefined && draft !== null) {
      return this.workflowService.prepare(agent.id, agent.tenant_id, draft);
    }
    const stored = await this.workflowService.getStored(agent.id, agent.tenant_id);
    if (!stored) throw new BadRequestException('Save the workflow, or send one with the test');
    return stored;
  }

  /** The model the agent routes to today, so a first workflow starts from it. */
  private async defaultRoute(agent: Agent): Promise<ModelRoute | null> {
    try {
      const resolved = await this.resolveService.resolveForTier(
        agent.id,
        agent.tenant_id,
        'default',
        'default',
      );
      return resolved.route ?? null;
    } catch (error) {
      this.logger.warn(`Could not read the default route of agent=${agent.id}: ${error}`);
      return null;
    }
  }
}
