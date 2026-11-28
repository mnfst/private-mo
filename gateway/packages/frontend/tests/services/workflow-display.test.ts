import { describe, it, expect } from 'vitest';
import type {
  ModelRoute,
  WorkflowConditionNode,
  WorkflowRunResult,
  WorkflowTraceStep,
} from 'manifest-shared';
import { createConditionNode, createPrivacyWorkflow } from 'manifest-shared';
import type { AvailableModel } from '../../src/services/api';
import {
  conditionSummary,
  formatMs,
  formatRunTime,
  nodeSummary,
  routeModelLabel,
  runSummary,
  stepFailed,
  stepOutcome,
} from '../../src/services/workflow-display';

const ROUTE: ModelRoute = { provider: 'openai', authType: 'api_key', model: 'gpt-5' };

function model(overrides: Partial<AvailableModel>): AvailableModel {
  return {
    model_name: 'gpt-5',
    provider: 'openai',
    input_price_per_token: null,
    output_price_per_token: null,
    context_window: 0,
    capability_reasoning: false,
    capability_code: false,
    quality_score: 0,
    ...overrides,
  };
}

function condition(patch: Partial<WorkflowConditionNode>): WorkflowConditionNode {
  return { ...createConditionNode('c'), ...patch };
}

function classifierStep(detail: WorkflowTraceStep['detail'], output = 'yes'): WorkflowTraceStep {
  return { nodeId: 'k', type: 'classifier', label: 'Check', output, durationMs: 5, detail };
}

function result(patch: Partial<WorkflowRunResult>): WorkflowRunResult {
  return {
    steps: [],
    inferenceNodeId: null,
    route: null,
    metadata: {},
    durationMs: 0,
    error: null,
    ...patch,
  };
}

describe('conditionSummary', () => {
  it('says the step is not set up while no key is chosen', () => {
    expect(conditionSummary(condition({ key: '' }))).toBe('Not set up yet');
  });

  it('describes a metadata comparison', () => {
    expect(conditionSummary(condition({ key: 'private', value: 'true' }))).toBe('private = true');
  });

  it('prefixes header checks and shows an ellipsis for a missing value', () => {
    const node = condition({ source: 'header', key: 'x-plan', operator: 'contains' });
    expect(conditionSummary(node)).toBe('header x-plan contains …');
  });

  it('describes an "is set" check without a value', () => {
    expect(conditionSummary(condition({ key: 'tier', operator: 'exists' }))).toBe('tier is set');
  });
});

describe('routeModelLabel', () => {
  it('asks for a model when there is no route', () => {
    expect(routeModelLabel(null, [])).toBe('Choose a model');
  });

  it('prefers the display name of the model from the same provider', () => {
    const models = [
      model({ provider: 'openrouter', display_name: 'Via OpenRouter' }),
      model({ provider: 'OpenAI', display_name: 'GPT-5' }),
    ];
    expect(routeModelLabel(ROUTE, models)).toBe('GPT-5');
  });

  it('falls back to a model of the same name from another provider', () => {
    const models = [model({ provider: 'openrouter', display_name: 'Via OpenRouter' })];
    expect(routeModelLabel(ROUTE, models)).toBe('Via OpenRouter');
  });

  it('shows the model id without its custom-provider prefix when nothing matches', () => {
    const route: ModelRoute = {
      provider: 'custom:p1',
      authType: 'api_key',
      model: 'custom:p1/llama',
    };
    expect(routeModelLabel(route, [])).toBe('llama');
  });
});

describe('nodeSummary', () => {
  const definition = createPrivacyWorkflow({ standard: ROUTE, private: null, classifier: null });
  const byId = (id: string) => definition.nodes.find((n) => n.id === id)!;

  it('summarises each kind of step', () => {
    expect(nodeSummary(byId('request'), [])).toBe('Every request');
    expect(nodeSummary(byId('already-private'), [])).toBe('private = true');
    expect(nodeSummary(byId('privacy-check'), [])).toBe('Choose a model');
    expect(nodeSummary(byId('standard'), [])).toBe('gpt-5');
  });
});

describe('stepOutcome and stepFailed', () => {
  it('returns nothing for a missing step or a step that is not an AI check', () => {
    expect(stepOutcome(undefined)).toBeNull();
    expect(stepOutcome({ ...classifierStep({}), type: 'condition' })).toBeNull();
  });

  it('names the failure, with underscores turned into spaces', () => {
    const step = classifierStep({ failed: 'timed_out' }, 'no');
    expect(stepOutcome(step)).toBe('timed out → no');
    expect(stepFailed(step)).toBe(true);
  });

  it('reports a skipped check', () => {
    expect(stepOutcome(classifierStep({ skipped: 'empty' }))).toBe('skipped → yes');
  });

  it('shows the score with two decimals', () => {
    const step = classifierStep({ score: 0.934 });
    expect(stepOutcome(step)).toBe('0.93 → yes');
    expect(stepFailed(step)).toBe(false);
  });

  it('shows only the branch when there is no score', () => {
    expect(stepOutcome(classifierStep({}, 'no'))).toBe('no');
  });

  it('is not failed when there is no step', () => {
    expect(stepFailed(undefined)).toBe(false);
  });
});

describe('runSummary', () => {
  it('shows the error of a failed run', () => {
    expect(runSummary(result({ error: 'No model step reached' }), [])).toBe(
      'No model step reached',
    );
  });

  it('names the last step and its model', () => {
    const steps = [{ ...classifierStep({}), type: 'inference' as const, label: 'Standard model' }];
    expect(runSummary(result({ steps, route: ROUTE }), [])).toBe('Standard model · gpt-5');
  });

  it('falls back to "Model" when the run has no named step', () => {
    expect(runSummary(result({ route: ROUTE }), [])).toBe('Model · gpt-5');
  });
});

describe('formatMs', () => {
  it('shows milliseconds under a second and seconds above', () => {
    expect(formatMs(12.4)).toBe('12 ms');
    expect(formatMs(999)).toBe('999 ms');
    expect(formatMs(1500)).toBe('1.5 s');
  });
});

describe('formatRunTime', () => {
  const now = new Date(2026, 10, 28, 18, 0, 0);

  it('shows only the time for a run of today', () => {
    const iso = new Date(2026, 10, 28, 14, 3, 5).toISOString();
    expect(formatRunTime(iso, now)).toBe('14:03:05');
  });

  it('shows the day and the time without seconds for an older run', () => {
    const iso = new Date(2026, 10, 27, 9, 7, 30).toISOString();
    expect(formatRunTime(iso, now)).toBe('Nov 27, 09:07');
  });

  it('returns an empty string for an unreadable date', () => {
    expect(formatRunTime('not a date', now)).toBe('');
  });

  it('compares with the current date by default', () => {
    expect(formatRunTime(new Date().toISOString())).toMatch(/^\d{2}:\d{2}:\d{2}$/);
  });
});
