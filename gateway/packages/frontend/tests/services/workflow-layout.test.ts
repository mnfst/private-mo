import { describe, it, expect } from 'vitest';
import {
  createDefaultWorkflow,
  createPrivacyWorkflow,
  type ModelRoute,
  type WorkflowDefinition,
  type WorkflowRunResult,
} from 'manifest-shared';
import {
  ADD_H,
  CANVAS_PAD,
  COL_GAP,
  END_GAP,
  END_ID,
  END_W,
  NODE_H,
  NODE_W,
  ROW_GAP,
  addItemId,
  edgeId,
  highlightForRun,
  layoutWorkflow,
  portOffset,
} from '../../src/services/workflow-layout';

const ROUTE: ModelRoute = { provider: 'openai', authType: 'api_key', model: 'gpt-5' };
const privacy = (): WorkflowDefinition =>
  createPrivacyWorkflow({ standard: ROUTE, private: ROUTE, classifier: ROUTE });
const PITCH_X = NODE_W + COL_GAP;
const PITCH_Y = NODE_H + ROW_GAP;

function item(definition: WorkflowDefinition, id: string) {
  const found = layoutWorkflow(definition).items.find((i) => i.id === id);
  if (!found) throw new Error(`no item ${id}`);
  return found;
}

describe('layoutWorkflow', () => {
  it('lays the default flow out on one row: request, model, response', () => {
    const layout = layoutWorkflow(createDefaultWorkflow(ROUTE));
    expect(layout.items.map((i) => [i.id, i.kind, i.x, i.y])).toEqual([
      ['request', 'node', CANVAS_PAD, CANVAS_PAD],
      ['standard', 'node', CANVAS_PAD + PITCH_X, CANVAS_PAD],
      [END_ID, 'end', CANVAS_PAD + PITCH_X + NODE_W + END_GAP, CANVAS_PAD + (NODE_H - 48) / 2],
    ]);
    expect(layout.width).toBe(CANVAS_PAD + PITCH_X + NODE_W + END_GAP + END_W + CANVAS_PAD);
    expect(layout.height).toBe(CANVAS_PAD * 2 + NODE_H);
  });

  it('puts every model in the last column and the "true" branch on top', () => {
    const definition = privacy();
    const lastColumn = CANVAS_PAD + 3 * PITCH_X;
    expect(item(definition, 'private')).toMatchObject({ x: lastColumn, y: CANVAS_PAD });
    expect(item(definition, 'standard')).toMatchObject({ x: lastColumn, y: CANVAS_PAD + PITCH_Y });
    expect(item(definition, 'already-private').x).toBe(CANVAS_PAD + PITCH_X);
    expect(item(definition, 'privacy-check').x).toBe(CANVAS_PAD + 2 * PITCH_X);
  });

  it('centres a step across the branches it owns', () => {
    const definition = privacy();
    // The If owns both rows; the AI check only owns the standard model's row.
    expect(item(definition, 'already-private').y).toBe(CANVAS_PAD + PITCH_Y / 2);
    expect(item(definition, 'request').y).toBe(CANVAS_PAD + PITCH_Y / 2);
    expect(item(definition, 'privacy-check').y).toBe(CANVAS_PAD + PITCH_Y);
    expect(layoutWorkflow(definition).height).toBe(CANVAS_PAD * 2 + 2 * NODE_H + ROW_GAP);
  });

  it('draws one connector per branch, plus one from each model to the response', () => {
    const layout = layoutWorkflow(privacy());
    expect(layout.edges.map((e) => `${e.id}>${e.to}:${e.kind}:${e.label}`)).toEqual([
      'request:next>already-private:branch:null',
      'already-private:true>private:branch:true',
      'already-private:false>privacy-check:branch:false',
      'privacy-check:yes>private:branch:yes',
      'privacy-check:no>standard:branch:no',
      'private:end>__end__:end:null',
      'standard:end>__end__:end:null',
    ]);
    const first = layout.edges[0]!;
    expect(first.path).toMatch(/^M \d+ \d+(\.\d+)? C /);
    expect(first.mid.x).toBeGreaterThan(first.sx);
    expect(first.mid.x).toBeLessThan(first.tx);
  });

  it('shows an "add step" placeholder for every open branch', () => {
    const definition = privacy();
    definition.nodes.find((n) => n.id === 'privacy-check')!.outputs.yes = null;
    const layout = layoutWorkflow(definition);
    const add = layout.items.find((i) => i.kind === 'add')!;
    expect(add).toMatchObject({
      id: 'add:privacy-check:yes',
      parent: { nodeId: 'privacy-check', port: 'yes' },
      height: ADD_H,
    });
    expect(add.x).toBe(CANVAS_PAD + 3 * PITCH_X);
    expect(layout.edges.find((e) => e.to === add.id)?.kind).toBe('open');
  });

  it('copes with a request that has nothing after it', () => {
    const definition = createDefaultWorkflow(ROUTE);
    definition.nodes[0]!.outputs.next = null;
    definition.nodes.pop();
    const layout = layoutWorkflow(definition);
    expect(layout.items.map((i) => i.kind)).toEqual(['node', 'add', 'end']);
    expect(layout.items[2]!.y).toBe(CANVAS_PAD + (NODE_H - 48) / 2);
  });

  it('gives a step its own row when every branch joins a model placed earlier', () => {
    const definition = privacy();
    const check = definition.nodes.find((n) => n.id === 'privacy-check')!;
    check.outputs = { yes: 'private', no: 'private' };
    definition.nodes = definition.nodes.filter((n) => n.id !== 'standard');
    expect(item(definition, 'privacy-check').y).toBe(CANVAS_PAD + PITCH_Y);
    expect(item(definition, 'private').y).toBe(CANVAS_PAD);
  });

  it('treats a branch that points to a missing step as an open branch', () => {
    const definition = createDefaultWorkflow(ROUTE);
    definition.nodes[0]!.outputs.next = 'ghost';
    const layout = layoutWorkflow(definition);
    expect(layout.items.map((i) => i.id)).toEqual(['request', 'add:request:next', END_ID]);
    expect(layout.edges.map((e) => `${e.id}:${e.kind}`)).toEqual(['request:next:open']);
  });
});

describe('layout helpers', () => {
  it('names placeholders and connectors', () => {
    expect(addItemId({ nodeId: 'a', port: 'true' })).toBe('add:a:true');
    expect(edgeId('a', 'true')).toBe('a:true');
    expect(edgeId('a', null)).toBe('a:end');
  });

  it('spreads two outputs over the height of a step and centres a single one', () => {
    const definition = privacy();
    const condition = definition.nodes.find((n) => n.id === 'already-private')!;
    expect(portOffset(condition, 'true')).toBe(Math.round(NODE_H * 0.3));
    expect(portOffset(condition, 'false')).toBe(Math.round(NODE_H * 0.7));
    expect(portOffset(definition.nodes[0]!, 'next')).toBe(NODE_H / 2);
  });
});

describe('highlightForRun', () => {
  const run: WorkflowRunResult = {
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
        nodeId: 'already-private',
        type: 'condition',
        label: 'x',
        output: 'true',
        durationMs: 0,
        detail: {},
      },
      { nodeId: 'private', type: 'inference', label: 'x', output: null, durationMs: 0, detail: {} },
    ],
    inferenceNodeId: 'private',
    route: ROUTE,
    metadata: {},
    durationMs: 3,
    error: null,
  };

  it('lights the steps and branches a run went through, up to the response', () => {
    const highlight = highlightForRun(run);
    expect([...highlight.nodes]).toEqual(['request', 'already-private', 'private', END_ID]);
    expect([...highlight.edges]).toEqual(['request:next', 'already-private:true', 'private:end']);
  });

  it('stops before the response when the run failed, and is empty without a run', () => {
    const failed = highlightForRun({ ...run, inferenceNodeId: null });
    expect(failed.nodes.has(END_ID)).toBe(false);
    expect(highlightForRun(null).nodes.size).toBe(0);
    expect(highlightForRun(undefined).edges.size).toBe(0);
  });
});
