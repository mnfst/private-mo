import { Logger } from '@nestjs/common';
import { createDefaultWorkflow } from 'manifest-shared';
import { complete, makeService, row } from './__tests__/workflow.service.fixtures';
import { storedTimestampToIso } from './workflow.service';

describe('WorkflowService stored and active workflow', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warn.mockRestore();
    jest.useRealTimers();
  });

  describe('getStored', () => {
    it('returns the stored workflow whether or not it is on', async () => {
      const { service } = makeService(row({ enabled: false }));
      await expect(service.getStored('agent-1', 'tenant-1')).resolves.toEqual(complete());
    });

    it('returns null when nothing is stored', async () => {
      const { service } = makeService(null);
      await expect(service.getStored('agent-1', 'tenant-1')).resolves.toBeNull();
    });
  });

  describe('getActive', () => {
    it('returns the workflow that is switched on and reads it once', async () => {
      const { service, repo } = makeService(row({ enabled: true }));

      await expect(service.getActive('agent-1')).resolves.toEqual(complete());
      await expect(service.getActive('agent-1')).resolves.toEqual(complete());
      expect(repo.findOne).toHaveBeenCalledTimes(1);
      expect(repo.findOne).toHaveBeenCalledWith({ where: { agent_id: 'agent-1' } });
    });

    it('remembers that an agent has no workflow', async () => {
      const { service, repo } = makeService(null);

      await expect(service.getActive('agent-1')).resolves.toBeNull();
      await expect(service.getActive('agent-1')).resolves.toBeNull();
      expect(repo.findOne).toHaveBeenCalledTimes(1);
    });

    it('ignores a workflow that is switched off', async () => {
      const { service } = makeService(row({ enabled: false }));
      await expect(service.getActive('agent-1')).resolves.toBeNull();
    });

    it('ignores a switched-on workflow that is incomplete', async () => {
      const incomplete = row({ enabled: true, definition: createDefaultWorkflow(null) });
      const { service } = makeService(incomplete);

      await expect(service.getActive('agent-1')).resolves.toBeNull();
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('switched on but incomplete'));
    });

    it('ignores a switched-on workflow that is unreadable', async () => {
      const { service } = makeService(row({ enabled: true, definition: [] as never }));
      await expect(service.getActive('agent-1')).resolves.toBeNull();
    });

    it('reads again after the agent routing is invalidated', async () => {
      const { service, repo, routingCache } = makeService(null);
      await service.getActive('agent-1');

      repo.findOne.mockResolvedValue(row({ enabled: true }));
      await expect(service.getActive('agent-1')).resolves.toBeNull();

      routingCache.invalidateAgent('agent-1');
      await expect(service.getActive('agent-1')).resolves.toEqual(complete());
      expect(repo.findOne).toHaveBeenCalledTimes(2);
    });

    it('drops its copy when the workflow is saved', async () => {
      const { service, repo } = makeService(null);
      await expect(service.getActive('agent-1')).resolves.toBeNull();

      await service.save('agent-1', 'tenant-1', complete(), true);
      repo.findOne.mockResolvedValue(row({ enabled: true }));

      await expect(service.getActive('agent-1')).resolves.toEqual(complete());
    });
  });
});

describe('storedTimestampToIso', () => {
  it('returns null when there is no timestamp', () => {
    expect(storedTimestampToIso(null)).toBeNull();
    expect(storedTimestampToIso(undefined)).toBeNull();
  });

  it('reads a naive database timestamp as UTC', () => {
    expect(storedTimestampToIso('2026-11-28 10:00:00.123')).toBe('2026-11-28T10:00:00.123Z');
    expect(storedTimestampToIso('2026-11-28T10:00:00')).toBe('2026-11-28T10:00:00.000Z');
  });

  it('keeps a timestamp that already names its zone', () => {
    expect(storedTimestampToIso('2026-11-28T10:00:00.000Z')).toBe('2026-11-28T10:00:00.000Z');
    expect(storedTimestampToIso('2026-11-28T12:00:00+02:00')).toBe('2026-11-28T10:00:00.000Z');
  });

  it('undoes the local-time reading the database driver applied to a Date', () => {
    // The driver builds the Date from the stored wall-clock as if it were local time.
    const asReadByDriver = new Date(2026, 10, 28, 10, 0, 0, 0);
    expect(storedTimestampToIso(asReadByDriver)).toBe('2026-11-28T10:00:00.000Z');
  });

  it('returns null for text that is not a date', () => {
    expect(storedTimestampToIso('not a date')).toBeNull();
  });
});
