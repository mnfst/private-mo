import { describe, it, expect } from 'vitest';
import { workflowHealth } from '../../src/services/workflow-health';

const route = { provider: 'ollama', model: 'qwen', authType: 'local' };
const state = (over: Record<string, unknown> = {}) =>
  ({
    enabled: true,
    saved: true,
    updated_at: null,
    issues: [],
    definition: {
      version: 1,
      start: 'start',
      nodes: [
        { id: 'start', type: 'start', label: 'Start', outputs: { next: 'check' } },
        {
          id: 'check',
          type: 'classifier',
          label: 'Privacy',
          route,
          outputs: { yes: 'private', no: 'normal' },
        },
        { id: 'private', type: 'inference', label: 'Private', route, metadata: {}, outputs: {} },
        { id: 'normal', type: 'inference', label: 'Normal', route, metadata: {}, outputs: {} },
      ],
    },
    ...over,
  }) as never;

const oks = (s: unknown) => workflowHealth(s as never).map((c) => c.ok);

describe('workflowHealth', () => {
  it('is all green for a complete, enabled privacy flow', () => {
    expect(oks(state())).toEqual([true, true, true]);
  });

  it('flags a workflow that is off', () => {
    expect(oks(state({ enabled: false }))).toEqual([false, true, true]);
  });

  it('flags steps that have an issue or no model', () => {
    expect(oks(state({ issues: [{ nodeId: 'check' }] }))).toEqual([true, false, true]);
    expect(oks(state({ issues: [{ nodeId: 'private' }] }))).toEqual([true, true, false]);
    const s = state() as any;
    s.definition.nodes[2].route = null;
    expect(oks(s)).toEqual([true, true, false]);
  });

  it('needs the yes branch to end on a model', () => {
    const s = state() as any;
    s.definition.nodes[1].outputs.yes = 'start';
    expect(oks(s)).toEqual([true, true, false]);
    s.definition.nodes[1].outputs.yes = null;
    expect(oks(s)).toEqual([true, true, false]);
  });

  it('reads no workflow and no classifier as not ready', () => {
    expect(oks(null)).toEqual([false, false, false]);
    expect(oks(undefined)).toEqual([false, false, false]);
    const s = state() as any;
    s.definition.nodes = s.definition.nodes.filter((n: any) => n.type !== 'classifier');
    expect(oks(s)).toEqual([true, false, false]);
  });
});
