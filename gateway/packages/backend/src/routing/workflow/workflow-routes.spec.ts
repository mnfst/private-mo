import {
  createClassifierNode,
  createPrivacyWorkflow,
  type ModelRoute,
  type WorkflowDefinition,
} from 'manifest-shared';
import type { DiscoveredModel } from '../../model-discovery/model-fetcher';
import { canonicalRoute, canonicalizeWorkflowRoutes, workflowHasRoutes } from './workflow-routes';

function discovered(overrides: Partial<DiscoveredModel>): DiscoveredModel {
  return {
    id: 'gpt-4o',
    displayName: 'GPT-4o',
    provider: 'openai',
    contextWindow: 128000,
    inputPricePerToken: null,
    outputPricePerToken: null,
    capabilityReasoning: false,
    capabilityCode: false,
    qualityScore: 4,
    authType: 'api_key',
    ...overrides,
  };
}

const models: DiscoveredModel[] = [
  discovered({}),
  discovered({
    id: 'custom:abc/mistralai/Shieldstral-1.0-3B',
    provider: 'custom:abc',
    providerName: 'Shieldstral',
  }),
];

describe('canonicalRoute', () => {
  it('stores the internal model id of a custom provider model picked by its bare name', () => {
    const picked: ModelRoute = {
      provider: 'custom:abc',
      authType: 'api_key',
      model: 'mistralai/Shieldstral-1.0-3B',
    };
    expect(canonicalRoute(picked, models)).toEqual({
      provider: 'custom:abc',
      authType: 'api_key',
      model: 'custom:abc/mistralai/Shieldstral-1.0-3B',
      keyLabel: null,
    });
  });

  it('takes the provider casing from discovery', () => {
    expect(
      canonicalRoute({ provider: 'OpenAI', authType: 'api_key', model: 'gpt-4o' }, models),
    ).toEqual({
      provider: 'openai',
      authType: 'api_key',
      model: 'gpt-4o',
      keyLabel: null,
    });
  });

  it('keeps the pinned connection', () => {
    expect(
      canonicalRoute(
        { provider: 'openai', authType: 'api_key', model: 'gpt-4o', keyLabel: 'Work' },
        models,
      ),
    ).toEqual({ provider: 'openai', authType: 'api_key', model: 'gpt-4o', keyLabel: 'Work' });
  });

  it('keeps a route discovery does not know as given', () => {
    const unknown: ModelRoute = {
      provider: 'openai',
      authType: 'subscription',
      model: 'gpt-next',
      keyLabel: 'Personal',
    };
    expect(canonicalRoute(unknown, models)).toEqual(unknown);
    expect(
      canonicalRoute({ provider: 'mistral', authType: 'api_key', model: 'mistral-large' }, []),
    ).toEqual({ provider: 'mistral', authType: 'api_key', model: 'mistral-large', keyLabel: null });
  });
});

describe('canonicalizeWorkflowRoutes', () => {
  const draft = (): WorkflowDefinition =>
    createPrivacyWorkflow({
      standard: { provider: 'OpenAI', authType: 'api_key', model: 'gpt-4o' },
      private: null,
      classifier: {
        provider: 'custom:abc',
        authType: 'api_key',
        model: 'mistralai/Shieldstral-1.0-3B',
      },
    });

  it('rewrites the route of every classifier and model step that has one', () => {
    const definition = draft();
    const result = canonicalizeWorkflowRoutes(definition, models);
    const byId = new Map(result.nodes.map((node) => [node.id, node]));

    expect(byId.get('privacy-check')).toMatchObject({
      route: { provider: 'custom:abc', model: 'custom:abc/mistralai/Shieldstral-1.0-3B' },
    });
    expect(byId.get('standard')).toMatchObject({
      route: { provider: 'openai', authType: 'api_key', model: 'gpt-4o', keyLabel: null },
    });
    expect(byId.get('private')).toMatchObject({ route: null });
    expect(byId.get('request')).toBe(definition.nodes[0]);
    expect(byId.get('already-private')).toBe(definition.nodes[1]);
    expect(result.start).toBe('request');
  });

  it('does not change the workflow it was given', () => {
    const definition = draft();
    const before = JSON.stringify(definition);
    canonicalizeWorkflowRoutes(definition, models);
    expect(JSON.stringify(definition)).toBe(before);
  });
});

describe('workflowHasRoutes', () => {
  it('is true as soon as one step names a model', () => {
    expect(
      workflowHasRoutes(
        createPrivacyWorkflow({
          standard: null,
          private: null,
          classifier: { provider: 'custom:abc', authType: 'api_key', model: 'shield' },
        }),
      ),
    ).toBe(true);
  });

  it('is false for a draft without any model', () => {
    const definition = createPrivacyWorkflow({ standard: null, private: null, classifier: null });
    expect(workflowHasRoutes(definition)).toBe(false);
    expect(workflowHasRoutes({ ...definition, nodes: [createClassifierNode('c')] })).toBe(false);
  });
});
