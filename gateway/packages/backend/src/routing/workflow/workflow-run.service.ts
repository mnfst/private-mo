import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import type { WorkflowRunRecord, WorkflowRunResult } from 'manifest-shared';
import { WorkflowRun } from '../../entities/workflow-run.entity';

/**
 * Newest runs kept per agent; older ones are deleted as new ones arrive.
 * Sized so the dashboard Overview covers its 30-day range.
 */
export const WORKFLOW_RUNS_KEPT = 5000;
export const WORKFLOW_RUNS_LIST_MAX = 50;
export const WORKFLOW_RUNS_LIST_DEFAULT = 20;

/** Stored as UTC wall-clock, so read it back as text and label it UTC. */
const CREATED_AT_ISO = `to_char(run.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

interface RunRow {
  id: string;
  created_at: string;
  request_id: string | null;
  result: WorkflowRunResult;
}

/** Rolling history of the path each request took through an agent's workflow. */
@Injectable()
export class WorkflowRunService {
  private readonly logger = new Logger(WorkflowRunService.name);

  constructor(
    @InjectRepository(WorkflowRun)
    private readonly repo: Repository<WorkflowRun>,
  ) {}

  /** Best effort: a failed write must never fail the request being routed. */
  async record(
    tenantId: string,
    agentId: string,
    requestId: string | null | undefined,
    result: WorkflowRunResult,
  ): Promise<void> {
    try {
      await this.repo.insert({
        id: randomUUID(),
        tenant_id: tenantId,
        agent_id: agentId,
        request_id: requestId ?? null,
        result,
        created_at: new Date().toISOString(),
      });
      await this.prune(agentId);
    } catch (error) {
      this.logger.warn(`Failed to record workflow run for agent=${agentId}: ${error}`);
    }
  }

  async list(agentId: string, limit?: number): Promise<WorkflowRunRecord[]> {
    const requested = Number.isFinite(limit) ? Math.floor(limit as number) : 0;
    const take = Math.min(
      WORKFLOW_RUNS_LIST_MAX,
      requested > 0 ? requested : WORKFLOW_RUNS_LIST_DEFAULT,
    );
    const rows = await this.repo
      .createQueryBuilder('run')
      .select('run.id', 'id')
      .addSelect('run.request_id', 'request_id')
      .addSelect('run.result', 'result')
      .addSelect(CREATED_AT_ISO, 'created_at')
      .where('run.agent_id = :agentId', { agentId })
      .orderBy('run.created_at', 'DESC')
      .limit(take)
      .getRawMany<RunRow>();
    return rows.map((row) => ({
      id: row.id,
      created_at: row.created_at,
      request_id: row.request_id,
      result: row.result,
    }));
  }

  /** Runs since a date, newest first: the input of the dashboard Overview. */
  async since(agentId: string, from: Date): Promise<WorkflowRunRecord[]> {
    const rows = await this.repo
      .createQueryBuilder('run')
      .select('run.id', 'id')
      .addSelect('run.request_id', 'request_id')
      .addSelect('run.result', 'result')
      .addSelect(CREATED_AT_ISO, 'created_at')
      .where('run.agent_id = :agentId', { agentId })
      .andWhere('run.created_at >= :from', { from: from.toISOString() })
      .orderBy('run.created_at', 'DESC')
      .limit(WORKFLOW_RUNS_KEPT)
      .getRawMany<RunRow>();
    return rows.map((row) => ({
      id: row.id,
      created_at: row.created_at,
      request_id: row.request_id,
      result: row.result,
    }));
  }

  private async prune(agentId: string): Promise<void> {
    const stale = await this.repo.find({
      select: { id: true },
      where: { agent_id: agentId },
      order: { created_at: 'DESC' },
      skip: WORKFLOW_RUNS_KEPT,
      take: WORKFLOW_RUNS_LIST_MAX,
    });
    if (stale.length > 0) await this.repo.delete(stale.map((run) => run.id));
  }
}
