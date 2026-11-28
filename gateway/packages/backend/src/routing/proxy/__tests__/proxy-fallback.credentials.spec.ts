import { ProxyFallbackService } from '../proxy-fallback.service';

function makeService(key: unknown) {
  const providerKeyService = {
    selectProviderKey: jest.fn().mockResolvedValue(key),
    getProviderApiKey: jest.fn(),
  };
  const oauth = { unwrapToken: jest.fn().mockResolvedValue(null) };
  const service = new ProxyFallbackService(
    providerKeyService as never,
    {} as never,
    oauth as never,
    oauth as never,
    oauth as never,
    oauth as never,
    oauth as never,
    oauth as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
  return { service, providerKeyService };
}

const args = {
  agentId: 'agent-1',
  tenantId: 'tenant-1',
  provider: 'custom:abc',
  authType: 'api_key' as const,
  providerKeyLabel: 'Cloud Run',
};

describe('ProxyFallbackService.resolveCredentialsForRoute', () => {
  it('selects the key of the route the same way a fallback hop does', async () => {
    const { service, providerKeyService } = makeService({
      apiKey: 'decrypted-key',
      id: 'tp-9',
      region: null,
      label: 'Cloud Run',
      priority: 0,
    });

    await expect(service.resolveCredentialsForRoute(args)).resolves.toEqual({
      ok: true,
      apiKey: 'decrypted-key',
      rawApiKey: 'decrypted-key',
      resourceUrl: undefined,
      providerRegion: null,
      tenantProviderId: 'tp-9',
      keyLabel: 'Cloud Run',
    });
    expect(providerKeyService.selectProviderKey).toHaveBeenCalledWith(
      'tenant-1',
      'custom:abc',
      'api_key',
      'Cloud Run',
      'agent-1',
    );
  });

  it('reports a route that has no usable key', async () => {
    const { service } = makeService(null);

    await expect(service.resolveCredentialsForRoute(args)).resolves.toEqual({
      ok: false,
      reason: 'no_provider_key',
      tenantProviderId: null,
    });
  });
});
