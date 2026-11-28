import { ConfigService } from '@nestjs/config';
import type { ModelRoute, WorkflowRunResult } from 'manifest-shared';
import { ProxyService } from '../proxy.service';
import type { ProxyFallbackService } from '../proxy-fallback.service';
import type { WorkflowRouting, WorkflowRuntimeService } from '../workflow-runtime.service';

const privateRoute: ModelRoute = { provider: 'mistral', authType: 'api_key', model: 'private-1' };

const runResult: WorkflowRunResult = {
  steps: [
    {
      nodeId: 'request',
      type: 'start',
      label: 'Request',
      output: 'next',
      durationMs: 0,
      detail: {},
    },
    {
      nodeId: 'privacy-check',
      type: 'classifier',
      label: 'Private matter?',
      output: 'yes',
      durationMs: 120,
      detail: { score: 0.97 },
    },
    {
      nodeId: 'private',
      type: 'inference',
      label: 'Private model',
      output: null,
      durationMs: 0,
      detail: {},
    },
  ],
  inferenceNodeId: 'private',
  route: privateRoute,
  metadata: { private: 'true' },
  durationMs: 121,
  error: null,
};

const workflowRouting: WorkflowRouting = {
  result: runResult,
  resolved: {
    tier: 'default',
    route: privateRoute,
    fallback_routes: null,
    response_mode: 'buffered',
    confidence: 1,
    score: 0,
    reason: 'default',
    explicit_model_override: true,
  },
};

const forwardOf = (status: number, extra: Record<string, unknown> = {}) => ({
  response: new Response('{"ok":true}', {
    status,
    headers: { 'content-type': 'application/json' },
  }),
  isGoogle: false,
  isAnthropic: false,
  isChatGpt: false,
  ...extra,
});

function makeService(workflowRuntime?: { resolveForRequest: jest.Mock }) {
  const resolve = jest.fn().mockResolvedValue({
    tier: 'default',
    route: { provider: 'openai', authType: 'api_key', model: 'gpt-4o' },
    fallback_routes: [{ provider: 'anthropic', authType: 'api_key', model: 'claude' }],
    confidence: 1,
    score: 0,
    reason: 'default',
  });
  const resolveService = {
    resolve,
    resolveLazy: jest.fn().mockImplementation(() => resolve()),
    resolveForTier: jest.fn(),
    resolveHeaderTier: jest.fn().mockResolvedValue(null),
    pinRouteKeyLabel: jest.fn(async (_agent: string, _tenant: string, route: ModelRoute) => route),
  };
  const providerKeyService = {
    getProviderApiKey: jest.fn().mockResolvedValue('decrypted-key'),
    selectProviderKey: jest.fn().mockResolvedValue({
      apiKey: 'decrypted-key',
      id: 'tp-1',
      region: null,
      label: 'Default',
      priority: 0,
    }),
    hasRouteCredentials: jest.fn().mockResolvedValue(true),
  };
  const oauth = { unwrapToken: jest.fn().mockResolvedValue(null) };
  const fallbackService = {
    tryForwardToProvider: jest.fn().mockResolvedValue(forwardOf(200)),
    retryWireBody: jest.fn(),
    tryFallbacks: jest.fn(),
  };
  const limitCheck = { checkLimits: jest.fn().mockResolvedValue(null) };
  const autofixService = { maybeHeal: jest.fn().mockResolvedValue(null) };
  const modelDiscovery = { getModelsForAgent: jest.fn().mockResolvedValue([]) };
  const svc = new ProxyService(
    resolveService as never,
    modelDiscovery as never,
    providerKeyService as never,
    oauth as never,
    oauth as never,
    oauth as never,
    oauth as never,
    oauth as never,
    oauth as never,
    {
      recordTier: jest.fn(),
      recordCategory: jest.fn(),
      getRecentTiers: jest.fn().mockReturnValue([]),
      getRecentCategories: jest.fn().mockReturnValue([]),
    } as never,
    limitCheck as never,
    fallbackService as unknown as ProxyFallbackService,
    { get: jest.fn().mockReturnValue(undefined) } as unknown as ConfigService,
    { retrieve: jest.fn().mockReturnValue(null) } as never,
    { retrieve: jest.fn().mockReturnValue(null) } as never,
    { get: jest.fn().mockResolvedValue(null) } as never,
    { getSpecs: jest.fn().mockResolvedValue([]) } as never,
    autofixService as never,
    workflowRuntime as unknown as WorkflowRuntimeService | undefined,
  );
  return { svc, resolveService, fallbackService, limitCheck, autofixService, modelDiscovery };
}

const opts = (body: Record<string, unknown>, overrides: Record<string, unknown> = {}) => ({
  agentId: 'agent-1',
  tenantId: 'tenant-1',
  userId: 'user-1',
  body,
  sessionKey: 'sess-1',
  sessionCacheKey: 'cache-sess-1',
  agentName: 'demo-agent',
  headers: { 'x-manifest-metadata-team': 'red' },
  requestId: 'req-1',
  ...overrides,
});

const chatBody = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  model: 'gpt-4o',
  messages: [{ role: 'user', content: 'My biopsy came back' }],
  ...extra,
});

describe('ProxyService with a workflow', () => {
  it('lets the workflow pick the model instead of the regular routing', async () => {
    const workflowRuntime = { resolveForRequest: jest.fn().mockResolvedValue(workflowRouting) };
    const { svc, resolveService, fallbackService, modelDiscovery } = makeService(workflowRuntime);
    const body = chatBody({ metadata: { private: 'true' } });

    const result = await svc.proxyRequest(opts(body));

    expect(workflowRuntime.resolveForRequest).toHaveBeenCalledWith({
      agentId: 'agent-1',
      tenantId: 'tenant-1',
      body,
      resolveChatBody: undefined,
      headers: { 'x-manifest-metadata-team': 'red' },
      requestId: 'req-1',
    });
    // The model named in the body is ignored: no direct model call, no tiers.
    expect(resolveService.resolveHeaderTier).not.toHaveBeenCalled();
    expect(resolveService.resolveLazy).not.toHaveBeenCalled();
    expect(resolveService.resolve).not.toHaveBeenCalled();
    expect(modelDiscovery.getModelsForAgent).not.toHaveBeenCalled();

    const forwardArgs = fallbackService.tryForwardToProvider.mock.calls[0][0];
    expect(forwardArgs).toMatchObject({
      provider: 'mistral',
      model: 'private-1',
      authType: 'api_key',
    });
    expect(forwardArgs.paramMergeContext).toBeUndefined();
    expect(result.meta).toMatchObject({
      tier: 'direct',
      reason: 'direct',
      provider: 'mistral',
      model: 'private-1',
      workflow: { path: 'request>privacy-check:yes>private', metadata: { private: 'true' } },
    });
  });

  it('keeps the gateway-owned metadata away from the provider', async () => {
    const workflowRuntime = { resolveForRequest: jest.fn().mockResolvedValue(workflowRouting) };
    const { svc, fallbackService } = makeService(workflowRuntime);
    const body = chatBody({ metadata: { private: 'true' } });

    await svc.proxyRequest(opts(body));

    expect(body).not.toHaveProperty('metadata');
    expect(fallbackService.tryForwardToProvider.mock.calls[0][0].body).toBe(body);
  });

  it('gives the workflow the chat view of a request sent through another API', async () => {
    const workflowRuntime = { resolveForRequest: jest.fn().mockResolvedValue(workflowRouting) };
    const { svc } = makeService(workflowRuntime);

    await svc.proxyRequest(opts({ input: 'My biopsy came back' }, { apiMode: 'responses' }));

    const { resolveChatBody } = workflowRuntime.resolveForRequest.mock.calls[0][0];
    expect(typeof resolveChatBody).toBe('function');
    await expect(resolveChatBody()).resolves.toMatchObject({
      messages: [{ role: 'user', content: 'My biopsy came back' }],
    });
  });

  it('never heals or falls back a workflow request that the provider rejects', async () => {
    const workflowRuntime = { resolveForRequest: jest.fn().mockResolvedValue(workflowRouting) };
    const { svc, fallbackService, autofixService } = makeService(workflowRuntime);
    fallbackService.tryForwardToProvider.mockResolvedValue(
      forwardOf(400, {
        wireRequestBody: { model: 'private-1' },
        wireApiMode: 'chat_completions',
        retryWireBody: jest.fn(),
      }),
    );

    const result = await svc.proxyRequest(opts(chatBody()));

    expect(autofixService.maybeHeal).not.toHaveBeenCalled();
    expect(fallbackService.tryFallbacks).not.toHaveBeenCalled();
    expect(result.forward.response.status).toBe(400);
    expect(result.meta.workflow?.metadata).toEqual({ private: 'true' });
  });

  it('still heals a regular request, so the guard is specific to workflows', async () => {
    const workflowRuntime = { resolveForRequest: jest.fn().mockResolvedValue(null) };
    const { svc, fallbackService, autofixService } = makeService(workflowRuntime);
    fallbackService.tryForwardToProvider.mockResolvedValue(
      forwardOf(200, {
        wireRequestBody: { model: 'gpt-4o' },
        wireApiMode: 'chat_completions',
        retryWireBody: jest.fn(),
      }),
    );

    await svc.proxyRequest(opts(chatBody({ model: 'auto' })));

    expect(autofixService.maybeHeal).toHaveBeenCalledTimes(1);
  });

  it('uses the regular routing when the agent has no workflow switched on', async () => {
    const workflowRuntime = { resolveForRequest: jest.fn().mockResolvedValue(null) };
    const { svc, resolveService, fallbackService } = makeService(workflowRuntime);
    const body = chatBody({ model: 'auto', metadata: { team: 'red' } });

    const result = await svc.proxyRequest(opts(body));

    expect(resolveService.resolveLazy).toHaveBeenCalledTimes(1);
    expect(fallbackService.tryForwardToProvider.mock.calls[0][0]).toMatchObject({
      provider: 'openai',
      model: 'gpt-4o',
    });
    expect(body.metadata).toEqual({ team: 'red' });
    expect(result.meta.workflow).toBeUndefined();
  });

  it('behaves as before when the workflow runtime is not wired in', async () => {
    const { svc, resolveService } = makeService(undefined);

    const result = await svc.proxyRequest(opts(chatBody({ model: 'auto' })));

    expect(resolveService.resolveLazy).toHaveBeenCalledTimes(1);
    expect(result.meta.workflow).toBeUndefined();
  });

  it('does not run the workflow for a tenant over its limit', async () => {
    const workflowRuntime = { resolveForRequest: jest.fn().mockResolvedValue(workflowRouting) };
    const { svc, limitCheck, fallbackService } = makeService(workflowRuntime);
    limitCheck.checkLimits.mockResolvedValue({
      metricType: 'cost',
      actual: 12,
      threshold: 10,
      period: 'day',
    });

    const result = await svc.proxyRequest(opts(chatBody()));

    expect(workflowRuntime.resolveForRequest).not.toHaveBeenCalled();
    expect(fallbackService.tryForwardToProvider).not.toHaveBeenCalled();
    expect(result.meta.workflow).toBeUndefined();
  });

  it('fails the request when the workflow cannot pick a model', async () => {
    const failure = new Error('The workflow could not pick a model: no branch.');
    const workflowRuntime = { resolveForRequest: jest.fn().mockRejectedValue(failure) };
    const { svc, fallbackService } = makeService(workflowRuntime);

    await expect(svc.proxyRequest(opts(chatBody()))).rejects.toBe(failure);
    expect(fallbackService.tryForwardToProvider).not.toHaveBeenCalled();
  });
});
