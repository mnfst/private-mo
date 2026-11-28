import {
  createPrivacyWorkflow,
  type ModelRoute,
  type WorkflowDefinition,
  type WorkflowNode,
  type WorkflowRunResult,
  type WorkflowTraceStep,
} from 'manifest-shared';
import type { AvailableModel, CustomProviderData } from '../../../src/services/api';

export const ROUTE: ModelRoute = { provider: 'openai', authType: 'api_key', model: 'gpt-5' };

export function availableModel(overrides: Partial<AvailableModel> = {}): AvailableModel {
  return {
    model_name: 'gpt-5',
    provider: 'openai',
    input_price_per_token: null,
    output_price_per_token: null,
    context_window: 0,
    capability_reasoning: false,
    capability_code: false,
    quality_score: 0,
    display_name: 'GPT-5',
    ...overrides,
  };
}

export function customProvider(overrides: Partial<CustomProviderData> = {}): CustomProviderData {
  return {
    id: 'p1',
    name: 'Acme',
    alias: null,
    base_url: 'https://llm.acme.example/v1',
    api_kind: 'openai',
    has_api_key: true,
    models: [],
    created_at: '',
    ...overrides,
  } as CustomProviderData;
}

/** The privacy template with every model chosen. */
export function privacy(route: ModelRoute | null = ROUTE): WorkflowDefinition {
  return createPrivacyWorkflow({ standard: route, private: route, classifier: route });
}

export function nodeOf<T extends WorkflowNode['type']>(
  definition: WorkflowDefinition,
  id: string,
): Extract<WorkflowNode, { type: T }> {
  return definition.nodes.find((n) => n.id === id) as Extract<WorkflowNode, { type: T }>;
}

export function traceStep(patch: Partial<WorkflowTraceStep> = {}): WorkflowTraceStep {
  return {
    nodeId: 'privacy-check',
    type: 'classifier',
    label: 'Private matter?',
    output: 'yes',
    durationMs: 4,
    detail: {},
    ...patch,
  };
}

export function runResult(patch: Partial<WorkflowRunResult> = {}): WorkflowRunResult {
  return {
    steps: [],
    inferenceNodeId: 'standard',
    route: ROUTE,
    metadata: {},
    durationMs: 12,
    error: null,
    ...patch,
  };
}
