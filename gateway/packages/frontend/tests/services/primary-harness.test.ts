import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const getAgents = vi.fn();
const createAgent = vi.fn();
vi.mock('../../src/services/api/agents.js', () => ({
  getAgents: () => getAgents(),
  createAgent: (p: unknown) => createAgent(p),
}));

import {
  harnessPath,
  primaryHarness,
  resetPrimaryHarness,
  resolvePrimaryHarness,
} from '../../src/services/primary-harness';

describe('primary harness', () => {
  beforeEach(() => {
    resetPrimaryHarness();
    getAgents.mockReset();
    createAgent.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it('picks the first harness and builds paths from it', async () => {
    getAgents.mockResolvedValue({ agents: [{ agent_name: 'alpha' }, { agent_name: 'beta' }] });
    expect(harnessPath('/routing')).toBe('/');
    await expect(resolvePrimaryHarness()).resolves.toBe('alpha');
    expect(primaryHarness()).toBe('alpha');
    expect(harnessPath('/routing')).toBe('/harnesses/alpha/routing');
  });

  it('resolves once and shares an in-flight lookup', async () => {
    getAgents.mockResolvedValue({ agents: [{ agent_name: 'alpha' }] });
    const [a, b] = await Promise.all([resolvePrimaryHarness(), resolvePrimaryHarness()]);
    expect([a, b]).toEqual(['alpha', 'alpha']);
    await resolvePrimaryHarness();
    expect(getAgents).toHaveBeenCalledTimes(1);
  });

  it('prefers VITE_HARNESS_NAME when that harness exists', async () => {
    vi.stubEnv('VITE_HARNESS_NAME', 'beta');
    getAgents.mockResolvedValue({ agents: [{ agent_name: 'alpha' }, { agent_name: 'beta' }] });
    await expect(resolvePrimaryHarness()).resolves.toBe('beta');
  });

  it('creates private-mo on an account with no harness', async () => {
    getAgents.mockResolvedValue({ agents: [] });
    createAgent.mockResolvedValue({ agent: { name: 'private-mo' } });
    await expect(resolvePrimaryHarness()).resolves.toBe('private-mo');
    expect(createAgent).toHaveBeenCalledWith({ name: 'private-mo' });
  });

  it('creates the configured harness when it is missing', async () => {
    vi.stubEnv('VITE_HARNESS_NAME', 'mo');
    getAgents.mockResolvedValue({ agents: [] });
    createAgent.mockResolvedValue({ agent: { name: 'mo' } });
    await expect(resolvePrimaryHarness()).resolves.toBe('mo');
    expect(createAgent).toHaveBeenCalledWith({ name: 'mo' });
  });

  it('can retry after a failed lookup', async () => {
    getAgents.mockRejectedValueOnce(new Error('offline'));
    await expect(resolvePrimaryHarness()).rejects.toThrow('offline');
    getAgents.mockResolvedValue({ agents: [{ agent_name: 'alpha' }] });
    await expect(resolvePrimaryHarness()).resolves.toBe('alpha');
  });
});
