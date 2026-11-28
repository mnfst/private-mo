import { BadRequestException, Logger } from '@nestjs/common';
import {
  createDefaultWorkflow,
  WORKFLOW_DEFAULT_QUESTIONS,
  type ModelRoute,
  type WorkflowState,
} from 'manifest-shared';
import type { TenantContext } from '../../common/decorators/tenant-context.decorator';
import type { ResolveAgentService } from '../routing-core/resolve-agent.service';
import type { ResolveService } from '../resolve/resolve.service';
import type { WorkflowRuntimeService } from '../proxy/workflow-runtime.service';
import { WorkflowController } from './workflow.controller';
import type { WorkflowService } from './workflow.service';
import type { WorkflowRunService } from './workflow-run.service';

const ctx: TenantContext = { tenantId: 'tenant-1', userId: 'user-1' };
const route: ModelRoute = { provider: 'openai', authType: 'api_key', model: 'gpt-4o' };
const definition = createDefaultWorkflow(route);
const state: WorkflowState = {
  enabled: false,
  saved: true,
  definition,
  issues: [],
  updated_at: '2026-11-28T12:00:00.000Z',
};
const runResult = { steps: [], inferenceNodeId: 'standard', route, metadata: {} };

function makeController() {
  const workflowService = {
    getState: jest.fn().mockResolvedValue(state),
    save: jest.fn().mockResolvedValue(state),
    prepare: jest.fn().mockResolvedValue(definition),
    getStored: jest.fn().mockResolvedValue(definition),
  };
  const runService = {
    list: jest.fn().mockResolvedValue(['runs']),
    since: jest.fn().mockResolvedValue([]),
  };
  const runtime = { run: jest.fn().mockResolvedValue(runResult) };
  const resolveAgentService = {
    resolve: jest.fn().mockResolvedValue({ id: 'agent-1', tenant_id: 'tenant-1' }),
  };
  const resolveService = { resolveForTier: jest.fn().mockResolvedValue({ route }) };
  const controller = new WorkflowController(
    workflowService as unknown as WorkflowService,
    runService as unknown as WorkflowRunService,
    runtime as unknown as WorkflowRuntimeService,
    resolveAgentService as unknown as ResolveAgentService,
    resolveService as unknown as ResolveService,
  );
  return { controller, workflowService, runService, runtime, resolveAgentService, resolveService };
}

describe('WorkflowController', () => {
  describe('get', () => {
    it("returns the workflow, seeded with the agent's current model", async () => {
      const { controller, workflowService, resolveAgentService, resolveService } = makeController();

      await expect(controller.get(ctx, 'my-agent')).resolves.toBe(state);
      expect(resolveAgentService.resolve).toHaveBeenCalledWith('tenant-1', 'my-agent');
      expect(resolveService.resolveForTier).toHaveBeenCalledWith(
        'agent-1',
        'tenant-1',
        'default',
        'default',
      );
      expect(workflowService.getState).toHaveBeenCalledWith('agent-1', 'tenant-1', route);
    });

    it('seeds nothing when the agent has no model', async () => {
      const { controller, workflowService, resolveService } = makeController();
      resolveService.resolveForTier.mockResolvedValue({ route: null });

      await controller.get(ctx, 'my-agent');
      expect(workflowService.getState).toHaveBeenCalledWith('agent-1', 'tenant-1', null);
    });

    it('still answers when the current model cannot be read', async () => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      const { controller, workflowService, resolveService } = makeController();
      resolveService.resolveForTier.mockRejectedValue(new Error('boom'));

      await expect(controller.get(ctx, 'my-agent')).resolves.toBe(state);
      expect(workflowService.getState).toHaveBeenCalledWith('agent-1', 'tenant-1', null);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('agent=agent-1'));
      warn.mockRestore();
    });
  });

  describe('save', () => {
    it('saves the definition with the requested switch', async () => {
      const { controller, workflowService } = makeController();

      await expect(controller.save(ctx, 'my-agent', { definition, enabled: true })).resolves.toBe(
        state,
      );
      expect(workflowService.save).toHaveBeenCalledWith('agent-1', 'tenant-1', definition, true);
    });

    it('leaves the switch alone when it is not sent', async () => {
      const { controller, workflowService } = makeController();
      await controller.save(ctx, 'my-agent', { definition });
      expect(workflowService.save).toHaveBeenCalledWith(
        'agent-1',
        'tenant-1',
        definition,
        undefined,
      );
    });

    it('rejects a switch that is not a boolean', async () => {
      const { controller, workflowService, resolveAgentService } = makeController();

      await expect(
        controller.save(ctx, 'my-agent', { definition, enabled: 'yes' as never }),
      ).rejects.toThrow(new BadRequestException('enabled must be true or false'));
      expect(resolveAgentService.resolve).not.toHaveBeenCalled();
      expect(workflowService.save).not.toHaveBeenCalled();
    });

    it('passes a missing body on for the service to reject', async () => {
      const { controller, workflowService } = makeController();
      await controller.save(ctx, 'my-agent', undefined as never);
      expect(workflowService.save).toHaveBeenCalledWith(
        'agent-1',
        'tenant-1',
        undefined,
        undefined,
      );
    });
  });

  describe('test', () => {
    it('walks a draft sent with the test', async () => {
      const { controller, workflowService, runtime } = makeController();
      const draft = { version: 1 };

      await expect(
        controller.test(ctx, 'my-agent', {
          definition: draft as never,
          message: '  am I sick?  ',
          metadata: { private: 'true', count: 3 as never },
          headers: { 'X-Team': 'red', list: ['a'] as never },
        }),
      ).resolves.toBe(runResult);

      expect(workflowService.prepare).toHaveBeenCalledWith('agent-1', 'tenant-1', draft);
      expect(workflowService.getStored).not.toHaveBeenCalled();
      expect(runtime.run).toHaveBeenCalledWith(definition, {
        agentId: 'agent-1',
        tenantId: 'tenant-1',
        body: {
          messages: [{ role: 'user', content: 'am I sick?' }],
          metadata: { private: 'true' },
        },
        headers: { 'X-Team': 'red' },
      });
    });

    it('walks the stored workflow when no draft is sent', async () => {
      const { controller, workflowService, runtime } = makeController();

      await controller.test(ctx, 'my-agent', { message: 'hello' });

      expect(workflowService.getStored).toHaveBeenCalledWith('agent-1', 'tenant-1');
      expect(workflowService.prepare).not.toHaveBeenCalled();
      expect(runtime.run).toHaveBeenCalledWith(definition, {
        agentId: 'agent-1',
        tenantId: 'tenant-1',
        body: { messages: [{ role: 'user', content: 'hello' }], metadata: {} },
        headers: {},
      });
    });

    it('ignores metadata and headers that are not objects', async () => {
      const { controller, runtime } = makeController();
      await controller.test(ctx, 'my-agent', {
        message: 'hello',
        metadata: ['a'] as never,
        headers: 'x' as never,
      });
      expect(runtime.run.mock.calls[0][1]).toMatchObject({ body: { metadata: {} }, headers: {} });
    });

    it('asks to save first when there is nothing to test', async () => {
      const { controller, workflowService, runtime } = makeController();
      workflowService.getStored.mockResolvedValue(null);

      await expect(
        controller.test(ctx, 'my-agent', { message: 'hello', definition: null as never }),
      ).rejects.toThrow(new BadRequestException('Save the workflow, or send one with the test'));
      expect(runtime.run).not.toHaveBeenCalled();
    });

    it.each([[undefined], [{}], [{ message: '   ' }], [{ message: 42 }]])(
      'requires a message (%p)',
      async (body) => {
        const { controller, resolveAgentService } = makeController();
        await expect(controller.test(ctx, 'my-agent', body as never)).rejects.toThrow(
          new BadRequestException('Enter a message to test the workflow with'),
        );
        expect(resolveAgentService.resolve).not.toHaveBeenCalled();
      },
    );
  });

  describe('runs', () => {
    it('lists the runs of the agent', async () => {
      const { controller, runService } = makeController();

      await expect(controller.runs(ctx, 'my-agent')).resolves.toEqual(['runs']);
      expect(runService.list).toHaveBeenCalledWith('agent-1', undefined);
    });

    it('passes the requested limit as a number', async () => {
      const { controller, runService } = makeController();
      await controller.runs(ctx, 'my-agent', '5');
      expect(runService.list).toHaveBeenCalledWith('agent-1', 5);
    });
  });

  describe('overview', () => {
    afterEach(() => jest.useRealTimers());

    it('reads the range and the stored privacy questions', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-11-28T12:00:00.000Z'));
      const { controller, runService, workflowService } = makeController();
      workflowService.getStored.mockResolvedValue({
        ...definition,
        nodes: [...definition.nodes, { id: 'check', type: 'classifier', questions: ['Health?'] }],
      });
      const overview = await controller.overview(ctx, 'my-agent', '24h');
      expect(runService.since).toHaveBeenCalledWith('agent-1', new Date('2026-11-27T12:00:00.000Z'));
      expect(overview.range).toBe('24h');
      expect(overview.series).toHaveLength(25);
      expect(overview.questions).toEqual([{ question: 'Health?', count: 0 }]);
    });

    it('falls back to 7 days on an unknown range and works without a stored workflow', async () => {
      const { controller, workflowService } = makeController();
      workflowService.getStored.mockResolvedValue(null);
      const overview = await controller.overview(ctx, 'my-agent', 'year');
      expect(overview.range).toBe('7d');
      expect(overview.questions.map((q) => q.question)).toEqual([...WORKFLOW_DEFAULT_QUESTIONS]);
    });

    it('handles a workflow that has no privacy check', async () => {
      const { controller, workflowService } = makeController();
      workflowService.getStored.mockResolvedValue({
        ...definition,
        nodes: definition.nodes.filter((n) => n.type !== 'classifier'),
      });
      const overview = await controller.overview(ctx, 'my-agent');
      expect(overview.range).toBe('7d');
      expect(overview.questions).toEqual([]);
    });
  });
});
