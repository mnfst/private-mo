import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  parseWorkflowDefinition,
  workflowIssues,
  type ModelRoute,
  type WorkflowDefinition,
  type WorkflowIssue,
  type WorkflowState,
} from 'manifest-shared';
import { AgentWorkflow } from '../../entities/agent-workflow.entity';
import { TtlCache } from '../../common/utils/ttl-cache';
import { ModelDiscoveryService } from '../../model-discovery/model-discovery.service';
import { RoutingCacheService } from '../routing-core/routing-cache.service';
import { canonicalizeWorkflowRoutes, defaultWorkflow, workflowHasRoutes } from './workflow-routes';

const ACTIVE_CACHE_TTL_MS = 120_000;
const ACTIVE_CACHE_MAX_AGENTS = 5_000;

/**
 * Timestamps are stored as UTC wall-clock in `timestamp without time zone`
 * columns, and the pg driver reads them back as local time. Undo that shift so
 * the API always returns the real instant, whatever the server's timezone.
 */
export function storedTimestampToIso(value: string | Date | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    return new Date(value.getTime() - value.getTimezoneOffset() * 60_000).toISOString();
  }
  const normalized = value.replace(' ', 'T');
  const date = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(normalized) ? normalized : `${normalized}Z`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function activationMessage(issues: WorkflowIssue[]): string {
  const more = issues.length > 1 ? ` (and ${issues.length - 1} more)` : '';
  return `Fix this before switching the workflow on: ${issues[0].message}${more}.`;
}

@Injectable()
export class WorkflowService {
  private readonly logger = new Logger(WorkflowService.name);
  /** Per agent: the workflow that routes its requests, or null when it has none. */
  private readonly active = new TtlCache<string, { definition: WorkflowDefinition | null }>({
    maxSize: ACTIVE_CACHE_MAX_AGENTS,
    ttlMs: ACTIVE_CACHE_TTL_MS,
  });

  constructor(
    @InjectRepository(AgentWorkflow)
    private readonly repo: Repository<AgentWorkflow>,
    private readonly routingCache: RoutingCacheService,
    private readonly discoveryService: ModelDiscoveryService,
  ) {
    // Every routing write funnels through invalidateAgent(), on this instance
    // and (through the invalidation feed) on the others.
    this.routingCache.addInvalidationListener((agentId) => this.active.delete(agentId));
  }

  async getState(
    agentId: string,
    tenantId: string,
    defaultRoute: ModelRoute | null,
  ): Promise<WorkflowState> {
    const row = await this.repo.findOne({ where: { agent_id: agentId, tenant_id: tenantId } });
    const stored = row ? this.storedDefinition(row) : null;
    if (!row || !stored) {
      const models = await this.discoveryService.getModelsForAgent(tenantId, agentId);
      const definition = defaultWorkflow(models, defaultRoute);
      return {
        enabled: false,
        saved: false,
        definition,
        issues: workflowIssues(definition),
        updated_at: null,
      };
    }
    return this.toState(row, stored);
  }

  /** Parses a draft and gives its steps the routes a saved workflow would carry. */
  async prepare(agentId: string, tenantId: string, raw: unknown): Promise<WorkflowDefinition> {
    const parsed = parseWorkflowDefinition(raw);
    if (!parsed.ok) throw new BadRequestException(parsed.error);
    if (!workflowHasRoutes(parsed.definition)) return parsed.definition;
    const models = await this.discoveryService.getModelsForAgent(tenantId, agentId);
    return canonicalizeWorkflowRoutes(parsed.definition, models);
  }

  async save(
    agentId: string,
    tenantId: string,
    raw: unknown,
    enabled?: boolean,
  ): Promise<WorkflowState> {
    const definition = await this.prepare(agentId, tenantId, raw);
    const existing = await this.repo.findOne({ where: { agent_id: agentId, tenant_id: tenantId } });
    const nextEnabled = enabled ?? existing?.enabled ?? false;
    const issues = workflowIssues(definition);
    if (nextEnabled && issues.length > 0) throw new BadRequestException(activationMessage(issues));

    const now = new Date().toISOString();
    const row =
      existing ??
      Object.assign(new AgentWorkflow(), {
        agent_id: agentId,
        tenant_id: tenantId,
        created_at: now,
      });
    row.enabled = nextEnabled;
    row.definition = definition;
    row.updated_at = now;
    await this.repo.save(row);
    this.routingCache.invalidateAgent(agentId);
    return { enabled: nextEnabled, saved: true, definition, issues, updated_at: now };
  }

  /** The stored workflow of an agent, whether or not it is switched on. */
  async getStored(agentId: string, tenantId: string): Promise<WorkflowDefinition | null> {
    const row = await this.repo.findOne({ where: { agent_id: agentId, tenant_id: tenantId } });
    return row ? this.storedDefinition(row) : null;
  }

  /** The workflow that routes this agent's requests right now, or null. */
  async getActive(agentId: string): Promise<WorkflowDefinition | null> {
    const cached = this.active.get(agentId);
    if (cached) return cached.definition;
    const row = await this.repo.findOne({ where: { agent_id: agentId } });
    const definition = row?.enabled ? this.runnableDefinition(row) : null;
    this.active.set(agentId, { definition });
    return definition;
  }

  private storedDefinition(row: AgentWorkflow): WorkflowDefinition | null {
    const parsed = parseWorkflowDefinition(row.definition);
    if (parsed.ok) return parsed.definition;
    this.logger.warn(`Stored workflow of agent=${row.agent_id} is unreadable: ${parsed.error}`);
    return null;
  }

  private runnableDefinition(row: AgentWorkflow): WorkflowDefinition | null {
    const definition = this.storedDefinition(row);
    if (!definition) return null;
    const issues = workflowIssues(definition);
    if (issues.length === 0) return definition;
    this.logger.warn(
      `Workflow of agent=${row.agent_id} is switched on but incomplete (${issues[0].message}); ` +
        `using regular routing`,
    );
    return null;
  }

  private toState(row: AgentWorkflow, definition: WorkflowDefinition): WorkflowState {
    return {
      enabled: row.enabled,
      saved: true,
      definition,
      issues: workflowIssues(definition),
      updated_at: storedTimestampToIso(row.updated_at),
    };
  }
}
