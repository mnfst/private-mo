import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createDefaultWorkflow } from 'manifest-shared';

vi.mock('../../../src/services/toast-store.js', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

import {
  getWorkflow,
  getWorkflowOverview,
  getWorkflowRuns,
  saveWorkflow,
  testWorkflow,
} from '../../../src/services/api/workflow';

function setupFetch(response: unknown = {}, status = 200): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    statusText: '',
    json: async () => response,
    text: async () => JSON.stringify(response),
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('workflow API client', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { location: { origin: 'http://localhost', pathname: '/' } });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('getWorkflow GETs the harness workflow with a URL-encoded name', async () => {
    const fetchMock = setupFetch({ enabled: false });
    const out = await getWorkflow('my agent');
    expect(out).toEqual({ enabled: false });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost/api/v1/routing/my%20agent/workflow');
    expect(init.method).toBeUndefined();
  });

  it('getWorkflow never serves a cached copy', async () => {
    const fetchMock = setupFetch({ enabled: false });
    await getWorkflow('a');
    await getWorkflow('a');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('saveWorkflow PUTs the definition and the on/off state as JSON', async () => {
    const fetchMock = setupFetch({ enabled: true });
    const definition = createDefaultWorkflow(null);
    const out = await saveWorkflow('a', definition, true);
    expect(out).toEqual({ enabled: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/routing/a/workflow');
    expect(init.method).toBe('PUT');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(JSON.parse(init.body)).toEqual({ definition, enabled: true });
  });

  it('testWorkflow POSTs the sample input', async () => {
    const fetchMock = setupFetch({ steps: [] });
    const input = { message: 'hello', metadata: { private: 'true' } };
    const out = await testWorkflow('a', input);
    expect(out).toEqual({ steps: [] });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/routing/a/workflow/test');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual(input);
  });

  it('testWorkflow rejects with the server message on failure', async () => {
    setupFetch({ message: 'Bad workflow' }, 400);
    await expect(testWorkflow('a', { message: 'x' })).rejects.toThrow('Bad workflow');
  });

  it('getWorkflowRuns asks for 20 runs by default', async () => {
    const fetchMock = setupFetch([]);
    await getWorkflowRuns('a');
    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://localhost/api/v1/routing/a/workflow/runs?limit=20',
    );
  });

  it('getWorkflowOverview asks for the range', async () => {
    const fetchMock = setupFetch({ range: '24h' });
    await expect(getWorkflowOverview('a', '24h')).resolves.toEqual({ range: '24h' });
    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://localhost/api/v1/routing/a/workflow/overview?range=24h',
    );
  });

  it('getWorkflowRuns passes the requested limit', async () => {
    const fetchMock = setupFetch([{ id: 'r1' }]);
    const out = await getWorkflowRuns('a', 5);
    expect(out).toEqual([{ id: 'r1' }]);
    expect(fetchMock.mock.calls[0][0]).toContain('workflow/runs?limit=5');
  });
});
