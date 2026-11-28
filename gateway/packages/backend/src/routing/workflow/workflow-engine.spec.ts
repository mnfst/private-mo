import {
  createClassifierNode,
  createDefaultWorkflow,
  createInferenceNode,
  type WorkflowDefinition,
  type WorkflowInferenceNode,
  type WorkflowNode,
} from 'manifest-shared';
import { runWorkflow } from './workflow-engine';
import {
  input,
  privacy,
  privateRoute,
  scoring,
  shield,
  standard,
  withClassifier,
} from './__tests__/workflow-engine.fixtures';

describe('runWorkflow', () => {
  it('sends the request straight to the model of the default workflow', async () => {
    const classify = scoring(1);
    const result = await runWorkflow(createDefaultWorkflow(standard), input(), classify);

    expect(result.error).toBeNull();
    expect(result.inferenceNodeId).toBe('standard');
    expect(result.route).toEqual(standard);
    expect(result.metadata).toEqual({});
    expect(result.steps.map((step) => [step.nodeId, step.type, step.output])).toEqual([
      ['request', 'start', 'next'],
      ['standard', 'inference', null],
    ]);
    expect(result.steps[1].detail).toEqual({ provider: 'openai', model: 'gpt-4o' });
    expect(result.steps[0].detail).toEqual({});
    expect(typeof result.durationMs).toBe('number');
    expect(result.steps.every((step) => step.durationMs >= 0)).toBe(true);
    expect(classify).not.toHaveBeenCalled();
  });

  it('skips the classifier when the conversation is already marked private', async () => {
    const classify = scoring(0);
    const result = await runWorkflow(privacy(), input({ metadata: { private: 'true' } }), classify);

    expect(classify).not.toHaveBeenCalled();
    expect(result.inferenceNodeId).toBe('private');
    expect(result.route).toEqual(privateRoute);
    expect(result.metadata).toEqual({ private: 'true' });
    expect(result.steps[1]).toMatchObject({
      nodeId: 'already-private',
      type: 'condition',
      label: 'Already private?',
      output: 'true',
      detail: { source: 'metadata', key: 'private', actual: 'true', matched: true },
    });
  });

  it('routes to the private model when the classifier says yes', async () => {
    const classify = scoring(0.93);
    const result = await runWorkflow(privacy(), input(), classify);

    expect(classify).toHaveBeenCalledTimes(1);
    expect(classify.mock.calls[0][0]).toMatchObject({ id: 'privacy-check', route: shield });
    expect(classify.mock.calls[0][1]).toBe('My doctor said the results are bad');
    expect(result.steps.map((step) => `${step.nodeId}:${step.output}`)).toEqual([
      'request:next',
      'already-private:false',
      'privacy-check:yes',
      'private:null',
    ]);
    expect(result.steps[1].detail).toEqual({
      source: 'metadata',
      key: 'private',
      actual: null,
      matched: false,
    });
    expect(result.steps[2].detail).toEqual({
      threshold: 0.13,
      model: 'shieldstral',
      score: 0.93,
      verdict: 'yes',
      failed: null,
    });
    expect(result.metadata).toEqual({ private: 'true' });
  });

  it('routes to the standard model when the classifier says no', async () => {
    const result = await runWorkflow(privacy(), input(), scoring(0.04));

    expect(result.inferenceNodeId).toBe('standard');
    expect(result.route).toEqual(standard);
    expect(result.metadata).toEqual({});
    expect(result.steps[2]).toMatchObject({ output: 'no', detail: { score: 0.04, verdict: 'no' } });
  });

  it('reads a header when the condition checks one', async () => {
    const definition = privacy();
    const nodes = definition.nodes.map((node): WorkflowNode =>
      node.type === 'condition'
        ? { ...node, source: 'header', key: 'x-tier', operator: 'equals', value: 'gold' }
        : node,
    );
    const matched = await runWorkflow(
      { ...definition, nodes },
      input({ headers: { 'x-tier': 'Gold' } }),
      scoring(0),
    );
    expect(matched.steps[1]).toMatchObject({
      output: 'true',
      detail: { source: 'header', key: 'x-tier', actual: 'Gold', matched: true },
    });

    const missed = await runWorkflow({ ...definition, nodes }, input(), scoring(0));
    expect(missed.steps[1]).toMatchObject({ output: 'false', detail: { actual: null } });
  });

  it('ends on a model step that has no model yet, without an error', async () => {
    const result = await runWorkflow(createDefaultWorkflow(null), input(), scoring(0));

    expect(result.error).toBeNull();
    expect(result.inferenceNodeId).toBe('standard');
    expect(result.route).toBeNull();
    expect(result.steps[1].detail).toEqual({ provider: null, model: null });
  });

  it('returns a copy of the model step metadata', async () => {
    const definition = privacy();
    const marked = input({ metadata: { private: 'true' } });
    const result = await runWorkflow(definition, marked, scoring(0));
    const node = definition.nodes.find(
      (candidate) => candidate.id === 'private',
    ) as WorkflowInferenceNode;

    expect(result.metadata).toEqual(node.metadata);
    expect(result.metadata).not.toBe(node.metadata);
  });

  it('reports a branch that is not connected', async () => {
    const definition = withClassifier({});
    const nodes = definition.nodes.map((node): WorkflowNode =>
      node.type === 'classifier' ? { ...node, outputs: { yes: null, no: 'standard' } } : node,
    );
    const result = await runWorkflow({ ...definition, nodes }, input(), scoring(0.9));

    expect(result.error).toBe('The "yes" branch of "Private matter?" is not connected to a step.');
    expect(result.inferenceNodeId).toBeNull();
    expect(result.route).toBeNull();
    expect(result.metadata).toEqual({});
    expect(result.steps).toHaveLength(3);
  });

  it('reports a branch that points to a missing step, naming the step by id when unnamed', async () => {
    const definition: WorkflowDefinition = {
      version: 1,
      start: 'request',
      nodes: [{ id: 'request', type: 'start', label: '', outputs: { next: 'gone' } }],
    };
    const result = await runWorkflow(definition, input(), scoring(0));
    expect(result.error).toBe('The "next" branch of "request" is not connected to a step.');
  });

  it('reports a workflow without a request step', async () => {
    const result = await runWorkflow(
      { version: 1, start: 'missing', nodes: [createInferenceNode('only', standard)] },
      input(),
      scoring(0),
    );
    expect(result.error).toBe('The workflow has no request step.');
    expect(result.steps).toEqual([]);
  });

  it('stops a workflow that loops instead of reaching a model', async () => {
    const loop = createClassifierNode('loop');
    const definition: WorkflowDefinition = {
      version: 1,
      start: 'request',
      nodes: [
        { id: 'request', type: 'start', label: 'Request', outputs: { next: 'loop' } },
        { ...loop, route: shield, outputs: { yes: 'loop', no: 'loop' } },
      ],
    };
    const classify = scoring(0.9);
    const result = await runWorkflow(definition, input(), classify);

    expect(result.error).toBe('The workflow did not reach a model.');
    expect(result.inferenceNodeId).toBeNull();
    expect(classify).toHaveBeenCalledTimes(2);
  });
});
