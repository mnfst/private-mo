import { Logger } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { WorkflowRunResult } from 'manifest-shared';
import type { WorkflowRun } from '../../entities/workflow-run.entity';
import {
  WORKFLOW_RUNS_KEPT,
  WORKFLOW_RUNS_LIST_DEFAULT,
  WORKFLOW_RUNS_LIST_MAX,
  WorkflowRunService,
} from './workflow-run.service';

const result: WorkflowRunResult = {
  steps: [],
  inferenceNodeId: 'standard',
  route: { provider: 'openai', authType: 'api_key', model: 'gpt-4o' },
  metadata: {},
  durationMs: 3,
  error: null,
};

function makeService(rows: unknown[] = []) {
  const builder = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue(rows),
  };
  const repo = {
    insert: jest.fn().mockResolvedValue(undefined),
    find: jest.fn().mockResolvedValue([]),
    delete: jest.fn().mockResolvedValue(undefined),
    createQueryBuilder: jest.fn().mockReturnValue(builder),
  };
  const service = new WorkflowRunService(repo as unknown as Repository<WorkflowRun>);
  return { service, repo, builder };
}

describe('WorkflowRunService', () => {
  afterEach(() => jest.useRealTimers());

  describe('record', () => {
    it('stores the run with the request it belongs to', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-11-28T12:00:00.000Z'));
      const { service, repo } = makeService();

      await service.record('tenant-1', 'agent-1', 'req-1', result);

      expect(repo.insert).toHaveBeenCalledWith({
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        tenant_id: 'tenant-1',
        agent_id: 'agent-1',
        request_id: 'req-1',
        result,
        created_at: '2026-11-28T12:00:00.000Z',
      });
    });

    it('stores a run that has no request id', async () => {
      const { service, repo } = makeService();
      await service.record('tenant-1', 'agent-1', undefined, result);
      expect(repo.insert.mock.calls[0][0].request_id).toBeNull();
    });

    it('keeps only the newest runs of the agent', async () => {
      const { service, repo } = makeService();
      repo.find.mockResolvedValue([{ id: 'old-1' }, { id: 'old-2' }]);

      await service.record('tenant-1', 'agent-1', 'req-1', result);

      expect(repo.find).toHaveBeenCalledWith({
        select: { id: true },
        where: { agent_id: 'agent-1' },
        order: { created_at: 'DESC' },
        skip: WORKFLOW_RUNS_KEPT,
        take: WORKFLOW_RUNS_LIST_MAX,
      });
      expect(repo.delete).toHaveBeenCalledWith(['old-1', 'old-2']);
    });

    it('deletes nothing while the history is short', async () => {
      const { service, repo } = makeService();
      await service.record('tenant-1', 'agent-1', 'req-1', result);
      expect(repo.delete).not.toHaveBeenCalled();
    });

    it('never fails the request when the write fails', async () => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      const { service, repo } = makeService();
      repo.insert.mockRejectedValue(new Error('db down'));

      await expect(service.record('tenant-1', 'agent-1', 'req-1', result)).resolves.toBeUndefined();
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('agent=agent-1'));
      warn.mockRestore();
    });
  });

  describe('list', () => {
    const rows = [
      { id: 'run-2', created_at: '2026-11-28T12:00:01.000Z', request_id: null, result },
      { id: 'run-1', created_at: '2026-11-28T12:00:00.000Z', request_id: 'req-1', result },
    ];

    it('returns the newest runs first, with UTC timestamps', async () => {
      const { service, repo, builder } = makeService(rows);

      await expect(service.list('agent-1')).resolves.toEqual(rows);
      expect(repo.createQueryBuilder).toHaveBeenCalledWith('run');
      expect(builder.where).toHaveBeenCalledWith('run.agent_id = :agentId', {
        agentId: 'agent-1',
      });
      expect(builder.orderBy).toHaveBeenCalledWith('run.created_at', 'DESC');
      expect(builder.limit).toHaveBeenCalledWith(WORKFLOW_RUNS_LIST_DEFAULT);
      expect(builder.addSelect).toHaveBeenCalledWith(
        `to_char(run.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`,
        'created_at',
      );
    });

    it('honours a requested limit up to the maximum', async () => {
      const { service, builder } = makeService();

      await service.list('agent-1', 5.9);
      expect(builder.limit).toHaveBeenLastCalledWith(5);

      await service.list('agent-1', 1000);
      expect(builder.limit).toHaveBeenLastCalledWith(WORKFLOW_RUNS_LIST_MAX);
    });

    it.each([[0], [-3], [Number.NaN], [undefined]])(
      'uses the default limit for %p',
      async (limit) => {
        const { service, builder } = makeService();
        await service.list('agent-1', limit);
        expect(builder.limit).toHaveBeenCalledWith(WORKFLOW_RUNS_LIST_DEFAULT);
      },
    );
  });

  describe('since', () => {
    it('returns the runs from a date, newest first, capped at the kept count', async () => {
      const row = { id: 'r1', created_at: '2026-11-28T12:00:00.000Z', request_id: null, result };
      const { service, builder } = makeService([row]);
      const from = new Date('2026-11-21T12:00:00.000Z');

      await expect(service.since('agent-1', from)).resolves.toEqual([row]);
      expect(builder.where).toHaveBeenCalledWith('run.agent_id = :agentId', { agentId: 'agent-1' });
      expect(builder.andWhere).toHaveBeenCalledWith('run.created_at >= :from', {
        from: '2026-11-21T12:00:00.000Z',
      });
      expect(builder.orderBy).toHaveBeenCalledWith('run.created_at', 'DESC');
      expect(builder.limit).toHaveBeenCalledWith(WORKFLOW_RUNS_KEPT);
    });
  });
});
