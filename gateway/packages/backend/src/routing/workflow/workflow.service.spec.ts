import { BadRequestException, Logger } from '@nestjs/common';
import { createDefaultWorkflow, createPrivacyWorkflow } from 'manifest-shared';
import { AgentWorkflow } from '../../entities/agent-workflow.entity';
import type { DiscoveredModel } from '../../model-discovery/model-fetcher';
import {
  complete,
  makeService,
  privateRoute,
  row,
  shield,
  standard,
} from './__tests__/workflow.service.fixtures';

describe('WorkflowService', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warn.mockRestore();
    jest.useRealTimers();
  });

  describe('getState', () => {
    it('starts an agent without a workflow from its current model', async () => {
      const { service, repo } = makeService(null);
      const state = await service.getState('agent-1', 'tenant-1', standard);

      expect(repo.findOne).toHaveBeenCalledWith({
        where: { agent_id: 'agent-1', tenant_id: 'tenant-1' },
      });
      expect(state).toEqual({
        enabled: false,
        saved: false,
        definition: createPrivacyWorkflow({ standard, private: null, classifier: null }),
        issues: expect.arrayContaining([expect.objectContaining({ nodeId: 'private' })]),
        updated_at: null,
      });
    });

    it('lists what is missing when the agent has no model yet', async () => {
      const { service } = makeService(null);
      const state = await service.getState('agent-1', 'tenant-1', null);

      expect(state.saved).toBe(false);
      expect(state.issues.map((issue) => issue.nodeId)).toEqual([
        'privacy-check',
        'private',
        'standard',
      ]);
    });

    it('returns the stored workflow', async () => {
      const { service } = makeService(row({ enabled: true }));
      const state = await service.getState('agent-1', 'tenant-1', null);

      expect(state.enabled).toBe(true);
      expect(state.saved).toBe(true);
      expect(state.definition).toEqual(complete());
      expect(state.issues).toEqual([]);
      expect(state.updated_at).toBe('2026-11-28T10:00:00.000Z');
    });

    it('falls back to the default when the stored workflow is unreadable', async () => {
      const broken = row({ enabled: true, definition: { version: 9 } as never });
      const { service } = makeService(broken);
      const state = await service.getState('agent-1', 'tenant-1', standard);

      expect(state).toMatchObject({ enabled: false, saved: false, updated_at: null });
      expect(state.definition).toEqual(
        createPrivacyWorkflow({ standard, private: null, classifier: null }),
      );
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('agent=agent-1 is unreadable'));
    });
  });

  describe('prepare', () => {
    it('rejects a workflow whose shape is wrong', async () => {
      const { service, discoveryService } = makeService();
      await expect(service.prepare('agent-1', 'tenant-1', { version: 2 })).rejects.toThrow(
        new BadRequestException('Unsupported workflow version'),
      );
      expect(discoveryService.getModelsForAgent).not.toHaveBeenCalled();
    });

    it('does not look up models for a draft that names none', async () => {
      const { service, discoveryService } = makeService();
      const draft = createDefaultWorkflow(null);

      await expect(service.prepare('agent-1', 'tenant-1', draft)).resolves.toEqual(draft);
      expect(discoveryService.getModelsForAgent).not.toHaveBeenCalled();
    });

    it('stores the canonical route of every model the draft names', async () => {
      const models = [
        {
          id: 'custom:abc/shield',
          provider: 'custom:abc',
          authType: 'api_key',
        } as DiscoveredModel,
      ];
      const { service, discoveryService } = makeService(null, models);
      const draft = createPrivacyWorkflow({
        standard,
        private: privateRoute,
        classifier: { provider: 'custom:abc', authType: 'api_key', model: 'shield' },
      });

      const prepared = await service.prepare('agent-1', 'tenant-1', draft);

      expect(discoveryService.getModelsForAgent).toHaveBeenCalledTimes(1);
      expect(discoveryService.getModelsForAgent).toHaveBeenCalledWith('tenant-1', 'agent-1');
      expect(prepared.nodes.find((node) => node.id === 'privacy-check')).toMatchObject({
        route: shield,
      });
      expect(prepared.nodes.find((node) => node.id === 'standard')).toMatchObject({
        route: standard,
      });
    });
  });

  describe('save', () => {
    it('creates the row, switched off unless asked otherwise', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-11-28T12:00:00.000Z'));
      const { service, repo, routingCache } = makeService(null);

      const state = await service.save('agent-1', 'tenant-1', complete());

      expect(repo.save).toHaveBeenCalledTimes(1);
      const saved = repo.save.mock.calls[0][0];
      expect(saved).toBeInstanceOf(AgentWorkflow);
      expect(saved).toMatchObject({
        agent_id: 'agent-1',
        tenant_id: 'tenant-1',
        enabled: false,
        definition: complete(),
        created_at: '2026-11-28T12:00:00.000Z',
        updated_at: '2026-11-28T12:00:00.000Z',
      });
      expect(routingCache.invalidateAgent).toHaveBeenCalledWith('agent-1');
      expect(state).toEqual({
        enabled: false,
        saved: true,
        definition: complete(),
        issues: [],
        updated_at: '2026-11-28T12:00:00.000Z',
      });
    });

    it('switches a complete workflow on', async () => {
      const { service, repo } = makeService(null);
      const state = await service.save('agent-1', 'tenant-1', complete(), true);

      expect(state.enabled).toBe(true);
      expect(repo.save.mock.calls[0][0].enabled).toBe(true);
    });

    it('updates the existing row and keeps its switch when none is sent', async () => {
      const existing = row({ enabled: true, definition: createDefaultWorkflow(standard) });
      const { service, repo } = makeService(existing);

      const state = await service.save('agent-1', 'tenant-1', complete());

      expect(repo.save.mock.calls[0][0]).toBe(existing);
      expect(existing.created_at).toBe('2026-11-28T10:00:00.000Z');
      expect(existing.definition).toEqual(complete());
      expect(state.enabled).toBe(true);
    });

    it('switches an existing workflow off', async () => {
      const { service } = makeService(row({ enabled: true }));
      const state = await service.save('agent-1', 'tenant-1', complete(), false);
      expect(state.enabled).toBe(false);
    });

    it('saves an incomplete draft while it stays off', async () => {
      const { service, repo } = makeService(null);
      const state = await service.save('agent-1', 'tenant-1', createDefaultWorkflow(null), false);

      expect(repo.save).toHaveBeenCalled();
      expect(state.issues).toHaveLength(1);
      expect(state.enabled).toBe(false);
    });

    it('refuses to switch on a workflow that still has one thing to fix', async () => {
      const { service, repo, routingCache } = makeService(null);

      await expect(
        service.save('agent-1', 'tenant-1', createDefaultWorkflow(null), true),
      ).rejects.toThrow(
        new BadRequestException(
          'Fix this before switching the workflow on: Standard model: choose a model.',
        ),
      );
      expect(repo.save).not.toHaveBeenCalled();
      expect(routingCache.invalidateAgent).not.toHaveBeenCalled();
    });

    it('says how many more things are left to fix', async () => {
      const { service } = makeService(null);
      const draft = createPrivacyWorkflow({ standard: null, private: null, classifier: null });

      await expect(service.save('agent-1', 'tenant-1', draft, true)).rejects.toThrow(
        'Fix this before switching the workflow on: Private matter?: choose the model that answers (and 2 more).',
      );
    });

    it('refuses to keep an incomplete workflow switched on', async () => {
      const { service } = makeService(row({ enabled: true }));
      await expect(
        service.save('agent-1', 'tenant-1', createDefaultWorkflow(null)),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a malformed workflow before touching the database', async () => {
      const { service, repo } = makeService(null);
      await expect(service.save('agent-1', 'tenant-1', 'nope', false)).rejects.toThrow(
        'Workflow must be an object',
      );
      expect(repo.findOne).not.toHaveBeenCalled();
    });
  });
});
