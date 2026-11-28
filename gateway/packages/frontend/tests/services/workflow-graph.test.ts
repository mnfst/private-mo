import { describe, it, expect } from 'vitest';
import {
  createDefaultWorkflow,
  createPrivacyWorkflow,
  type ModelRoute,
  type WorkflowDefinition,
  type WorkflowNode,
} from 'manifest-shared';
import {
  connectPort,
  connectableNodes,
  insertNode,
  newNodeId,
  pruneUnreachable,
  removeNode,
  sameDefinition,
  swapBranches,
  updateNode,
} from '../../src/services/workflow-graph';

const ROUTE: ModelRoute = { provider: 'openai', authType: 'api_key', model: 'gpt-5' };
const privacy = (): WorkflowDefinition =>
  createPrivacyWorkflow({ standard: ROUTE, private: ROUTE, classifier: ROUTE });
const node = (definition: WorkflowDefinition, id: string): WorkflowNode =>
  definition.nodes.find((n) => n.id === id)!;

describe('newNodeId', () => {
  it('returns an id no other step uses', () => {
    const definition = privacy();
    const id = newNodeId(definition);
    expect(id).toMatch(/^n[a-z0-9]+$/);
    expect(definition.nodes.some((n) => n.id === id)).toBe(false);
  });
});

describe('insertNode', () => {
  it('puts an If on a branch and keeps what followed on its "false" output', () => {
    const before = createDefaultWorkflow(ROUTE);
    const { definition, nodeId } = insertNode(
      before,
      { nodeId: 'request', port: 'next' },
      'condition',
    );
    expect(node(definition, 'request').outputs.next).toBe(nodeId);
    expect(node(definition, nodeId).outputs).toEqual({ true: null, false: 'standard' });
    expect(before.nodes).toHaveLength(2);
  });

  it('keeps what followed on the "no" output of an AI check', () => {
    const { definition, nodeId } = insertNode(
      createDefaultWorkflow(ROUTE),
      { nodeId: 'request', port: 'next' },
      'classifier',
    );
    expect(node(definition, nodeId).outputs).toEqual({ yes: null, no: 'standard' });
  });

  it('adds a model on an open branch', () => {
    const start = insertNode(
      createDefaultWorkflow(ROUTE),
      { nodeId: 'request', port: 'next' },
      'condition',
    );
    const { definition, nodeId } = insertNode(
      start.definition,
      { nodeId: start.nodeId, port: 'true' },
      'inference',
    );
    expect(node(definition, nodeId)).toMatchObject({ type: 'inference', route: null });
    expect(node(definition, start.nodeId).outputs.true).toBe(nodeId);
  });

  it('replaces what a branch led to when a model is put there', () => {
    const { definition, nodeId } = insertNode(
      createDefaultWorkflow(ROUTE),
      { nodeId: 'request', port: 'next' },
      'inference',
    );
    expect(node(definition, 'request').outputs.next).toBe(nodeId);
    expect(definition.nodes.some((n) => n.id === 'standard')).toBe(false);
  });

  it('does nothing for an unknown step or branch', () => {
    const before = createDefaultWorkflow(ROUTE);
    expect(insertNode(before, { nodeId: 'ghost', port: 'next' }, 'condition')).toEqual({
      definition: before,
      nodeId: '',
    });
    expect(insertNode(before, { nodeId: 'request', port: 'nope' }, 'condition').nodeId).toBe('');
  });
});

describe('connectPort', () => {
  it('points a branch at an existing model', () => {
    const start = insertNode(
      createDefaultWorkflow(ROUTE),
      { nodeId: 'request', port: 'next' },
      'condition',
    );
    const definition = connectPort(
      start.definition,
      { nodeId: start.nodeId, port: 'true' },
      'standard',
    );
    expect(node(definition, start.nodeId).outputs).toEqual({ true: 'standard', false: 'standard' });
  });

  it('only connects to model steps, and ignores unknown ends', () => {
    const before = privacy();
    const at = { nodeId: 'privacy-check', port: 'yes' };
    expect(connectPort(before, at, 'already-private')).toBe(before);
    expect(connectPort(before, at, 'ghost')).toBe(before);
    expect(connectPort(before, { nodeId: 'ghost', port: 'yes' }, 'private')).toBe(before);
    expect(connectPort(before, { nodeId: 'privacy-check', port: 'nope' }, 'private')).toBe(before);
  });
});

describe('removeNode', () => {
  it('reconnects the parent to the "otherwise" branch of a removed step', () => {
    const definition = removeNode(privacy(), 'already-private');
    expect(node(definition, 'request').outputs.next).toBe('privacy-check');
    expect(definition.nodes.map((n) => n.id)).toEqual([
      'request',
      'privacy-check',
      'private',
      'standard',
    ]);
  });

  it('drops steps that only the removed step led to', () => {
    const definition = removeNode(privacy(), 'privacy-check');
    expect(node(definition, 'already-private').outputs).toEqual({
      true: 'private',
      false: 'standard',
    });
  });

  it('leaves the branches open when a model is removed', () => {
    const definition = removeNode(privacy(), 'private');
    expect(node(definition, 'already-private').outputs.true).toBeNull();
    expect(node(definition, 'privacy-check').outputs.yes).toBeNull();
  });

  it('never removes the request step or an unknown one', () => {
    const before = privacy();
    expect(removeNode(before, 'request')).toBe(before);
    expect(removeNode(before, 'ghost')).toBe(before);
  });
});

describe('updateNode and swapBranches', () => {
  it('changes a step without touching its id or type', () => {
    const definition = updateNode(privacy(), 'private', {
      label: 'EU model',
      id: 'hijack',
      type: 'start',
    } as Partial<WorkflowNode>);
    expect(node(definition, 'private')).toMatchObject({ label: 'EU model', type: 'inference' });
  });

  it('swaps the two outputs of an If or an AI check', () => {
    const definition = swapBranches(privacy(), 'already-private');
    expect(node(definition, 'already-private').outputs).toEqual({
      true: 'privacy-check',
      false: 'private',
    });
  });

  it('has nothing to swap on other steps', () => {
    const before = privacy();
    expect(swapBranches(before, 'request')).toBe(before);
    expect(swapBranches(before, 'private')).toBe(before);
    expect(swapBranches(before, 'ghost')).toBe(before);
  });
});

describe('pruneUnreachable, connectableNodes, sameDefinition', () => {
  it('drops steps no branch reaches and survives a broken start', () => {
    const definition = privacy();
    node(definition, 'request').outputs.next = 'private';
    expect(pruneUnreachable(definition).nodes.map((n) => n.id)).toEqual(['request', 'private']);
    node(definition, 'request').outputs.next = 'ghost';
    expect(pruneUnreachable(definition).nodes.map((n) => n.id)).toEqual(['request']);
    expect(pruneUnreachable({ ...definition, start: 'ghost' }).nodes).toEqual([]);
  });

  it('lists the model steps a branch can be sent to', () => {
    expect(connectableNodes(privacy()).map((n) => n.id)).toEqual(['private', 'standard']);
  });

  it('compares two definitions by content', () => {
    expect(sameDefinition(privacy(), privacy())).toBe(true);
    expect(sameDefinition(privacy(), createDefaultWorkflow(ROUTE))).toBe(false);
  });
});
