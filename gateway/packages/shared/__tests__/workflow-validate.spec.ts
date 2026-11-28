import {
  WORKFLOW_LIMITS,
  WORKFLOW_MAX_NODES,
  createInferenceNode,
  createPrivacyWorkflow,
  findWorkflowNode,
  parseWorkflowDefinition,
  type ModelRoute,
  type WorkflowDefinition,
} from '../src';

const ROUTE: ModelRoute = { provider: 'openai', authType: 'api_key', model: 'gpt-5' };

const complete = (): WorkflowDefinition =>
  createPrivacyWorkflow({ standard: ROUTE, private: ROUTE, classifier: ROUTE });

/** A raw definition as a client would send it, with one field of one step replaced. */
function withNode(id: string, patch: Record<string, unknown>): unknown {
  const definition = JSON.parse(JSON.stringify(complete())) as { nodes: Record<string, unknown>[] };
  definition.nodes = definition.nodes.map((node) =>
    node.id === id ? { ...node, ...patch } : node,
  );
  return definition;
}

function parseError(value: unknown): string {
  const result = parseWorkflowDefinition(value);
  if (result.ok) throw new Error('expected the definition to be rejected');
  return result.error;
}

function parsed(value: unknown): WorkflowDefinition {
  const result = parseWorkflowDefinition(value);
  if (!result.ok) throw new Error(result.error);
  return result.definition;
}

describe('parseWorkflowDefinition', () => {
  it('accepts the templates and returns them unchanged', () => {
    const definition = complete();
    const standard = findWorkflowNode(definition, 'standard');
    expect(parsed(definition)).toEqual({
      ...definition,
      nodes: definition.nodes.map((node) =>
        'route' in node ? { ...node, route: { ...ROUTE, keyLabel: null } } : node,
      ),
    });
    expect(standard).toBeDefined();
  });

  it('rejects what is not a workflow', () => {
    expect(parseError(null)).toBe('Workflow must be an object');
    expect(parseError([])).toBe('Workflow must be an object');
    expect(parseError({ version: 2, nodes: [] })).toBe('Unsupported workflow version');
    expect(parseError({ version: 1, nodes: [] })).toBe('A workflow needs steps');
    expect(parseError({ version: 1, nodes: 'x' })).toBe('A workflow needs steps');
  });

  it('limits the number of steps', () => {
    const nodes = Array.from({ length: WORKFLOW_MAX_NODES + 1 }, (_, i) =>
      createInferenceNode(`n${i}`, null),
    );
    expect(parseError({ version: 1, start: 'n0', nodes })).toBe(
      `A workflow can have at most ${WORKFLOW_MAX_NODES} steps`,
    );
  });

  it('rejects malformed steps', () => {
    expect(parseError({ version: 1, start: 'a', nodes: ['x'] })).toBe(
      'Each step must be an object',
    );
    expect(parseError({ version: 1, start: 'a', nodes: [{ id: 'bad id' }] })).toBe(
      'Each step needs a valid id',
    );
    expect(parseError({ version: 1, start: 'a', nodes: [{ type: 'start' }] })).toBe(
      'Each step needs a valid id',
    );
    expect(parseError({ version: 1, start: 'a', nodes: [{ id: 'a', type: 'loop' }] })).toContain(
      'Step "a" type must be one of',
    );
    expect(parseError(withNode('private', { label: 5 }))).toBe('Step "private" name must be text');
    expect(parseError(withNode('private', { label: 'x'.repeat(61) }))).toBe(
      'Step "private" name is longer than 60 characters',
    );
  });

  it('rejects two steps with the same id and a missing request step', () => {
    const duplicate = complete();
    duplicate.nodes.push(createInferenceNode('private', null));
    expect(parseError(duplicate)).toBe('Two steps share the id "private"');
    expect(parseError({ ...complete(), start: 'nope' })).toBe(
      'A workflow must begin with the request step',
    );
    expect(parseError({ ...complete(), start: 'private' })).toBe(
      'A workflow must begin with the request step',
    );
    expect(parseError({ ...complete(), start: 3 })).toBe(
      'A workflow must begin with the request step',
    );
  });

  it('validates an If step', () => {
    expect(parseError(withNode('already-private', { source: 'cookie' }))).toContain(
      'Already private? source must be one of',
    );
    expect(parseError(withNode('already-private', { operator: 'regex' }))).toContain(
      'Already private? operator must be one of',
    );
    expect(parseError(withNode('already-private', { key: 'not valid!' }))).toBe(
      'Already private?: "not valid!" is not a valid metadata name',
    );
    expect(parseError(withNode('already-private', { source: 'header', key: 'x_plan' }))).toBe(
      'Already private?: "x_plan" is not a valid header name',
    );
    expect(parseError(withNode('already-private', { value: 'v'.repeat(129) }))).toBe(
      'Already private? value is longer than 128 characters',
    );
    const header = parsed(withNode('already-private', { source: 'header', key: ' X-Plan ' }));
    expect(findWorkflowNode(header, 'already-private')).toMatchObject({ key: 'x-plan' });
    const draft = parsed(withNode('already-private', { key: undefined, value: null }));
    expect(findWorkflowNode(draft, 'already-private')).toMatchObject({ key: '', value: '' });
  });

  it('validates an AI check and clamps its numbers', () => {
    expect(parseError(withNode('privacy-check', { onError: 'maybe' }))).toContain(
      'Private matter? failure branch must be one of',
    );
    expect(parseError(withNode('privacy-check', { route: { provider: 'x' } }))).toBe(
      'Private matter? has an invalid model',
    );
    const clamped = parsed(
      withNode('privacy-check', {
        threshold: 4,
        timeoutMs: 5,
        route: null,
        questions: [' Why? ', '  '],
      }),
    );
    expect(findWorkflowNode(clamped, 'privacy-check')).toMatchObject({
      threshold: 1,
      timeoutMs: WORKFLOW_LIMITS.timeoutMin,
      route: null,
      questions: ['Why?'],
    });
    const legacy = parsed(withNode('privacy-check', { questions: undefined, question: 'Old?' }));
    expect(findWorkflowNode(legacy, 'privacy-check')).toMatchObject({ questions: ['Old?'] });
    expect(
      parseError(withNode('privacy-check', { questions: ['a', 'b', 'c', 'd', 'e', 'f'] })),
    ).toBe('Private matter? has more than 5 questions');
    const defaults = parsed(withNode('privacy-check', { threshold: 'high', timeoutMs: NaN }));
    expect(findWorkflowNode(defaults, 'privacy-check')).toMatchObject({
      threshold: WORKFLOW_LIMITS.thresholdDefault,
      timeoutMs: WORKFLOW_LIMITS.timeoutDefault,
    });
  });

  it('validates the metadata a model returns', () => {
    const tooMany = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`k${i}`, 'v']));
    expect(parseError(withNode('private', { metadata: tooMany }))).toBe(
      'Private model has more than 8 metadata entries',
    );
    expect(parseError(withNode('private', { metadata: 'x' }))).toBe(
      'Private model metadata must be an object',
    );
    expect(parseError(withNode('private', { metadata: { 'bad key': 'v' } }))).toBe(
      'Private model: metadata key "bad key" may only use a-z, 0-9, "-" and "_"',
    );
    expect(parseError(withNode('private', { metadata: { ok: 'é' } }))).toBe(
      'Private model: metadata value for "ok" must be 1 to 128 plain characters',
    );
    expect(parseError(withNode('private', { metadata: { ok: 5 } }))).toBe(
      'Private model: metadata value for "ok" must be 1 to 128 plain characters',
    );
    const cleaned = parsed(withNode('private', { metadata: { ' Private ': ' true ' } }));
    expect(findWorkflowNode(cleaned, 'private')).toMatchObject({ metadata: { private: 'true' } });
    const none = parsed(
      withNode('private', { metadata: null, route: { ...ROUTE, keyLabel: 'A' } }),
    );
    expect(findWorkflowNode(none, 'private')).toMatchObject({
      metadata: {},
      route: { ...ROUTE, keyLabel: 'A' },
    });
  });

  it('rejects branches that lead nowhere real', () => {
    expect(
      parseError(withNode('privacy-check', { outputs: { yes: 'ghost', no: 'standard' } })),
    ).toBe('Private matter?: branch "yes" points to a missing step');
    expect(
      parseError(withNode('privacy-check', { outputs: { yes: 'request', no: 'standard' } })),
    ).toBe('No branch can point back to the request step');
    expect(
      parseError(
        withNode('privacy-check', { outputs: { yes: 'already-private', no: 'standard' } }),
      ),
    ).toBe('A workflow cannot loop back on itself');
    expect(parseError(withNode('privacy-check', { label: '', outputs: { yes: 'ghost' } }))).toBe(
      'privacy-check: branch "yes" points to a missing step',
    );
  });

  it('keeps open branches and drops steps nothing leads to', () => {
    const open = parsed(withNode('privacy-check', { outputs: { yes: '', no: 7 } }));
    expect(findWorkflowNode(open, 'privacy-check')?.outputs).toEqual({ yes: null, no: null });
    expect(findWorkflowNode(open, 'standard')).toBeUndefined();
    expect(findWorkflowNode(open, 'private')).toBeDefined();
    const missing = parsed(withNode('privacy-check', { outputs: undefined }));
    expect(findWorkflowNode(missing, 'privacy-check')?.outputs).toEqual({ yes: null, no: null });
  });
});
