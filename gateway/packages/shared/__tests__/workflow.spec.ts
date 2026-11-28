import {
  WORKFLOW_LIMITS,
  WORKFLOW_PASSTHROUGH_PORT,
  WORKFLOW_PORTS,
  createClassifierNode,
  createConditionNode,
  createDefaultWorkflow,
  createInferenceNode,
  createPrivacyWorkflow,
  evaluateWorkflowCondition,
  findWorkflowNode,
  workflowIssues,
  workflowMetadataHeader,
  type ModelRoute,
  type WorkflowDefinition,
} from '../src';

const ROUTE: ModelRoute = { provider: 'openai', authType: 'api_key', model: 'gpt-5' };

const complete = (): WorkflowDefinition =>
  createPrivacyWorkflow({ standard: ROUTE, private: ROUTE, classifier: ROUTE });

describe('workflow helpers', () => {
  it('lists the output ports of every step type', () => {
    expect(WORKFLOW_PORTS.start).toEqual(['next']);
    expect(WORKFLOW_PORTS.condition).toEqual(['true', 'false']);
    expect(WORKFLOW_PORTS.classifier).toEqual(['yes', 'no']);
    expect(WORKFLOW_PORTS.inference).toEqual([]);
    expect(WORKFLOW_PASSTHROUGH_PORT).toEqual({
      start: 'next',
      condition: 'false',
      classifier: 'no',
      inference: null,
    });
  });

  it('finds a step by id', () => {
    const definition = complete();
    expect(findWorkflowNode(definition, 'private')?.label).toBe('Private model');
    expect(findWorkflowNode(definition, 'missing')).toBeUndefined();
    expect(findWorkflowNode(definition, null)).toBeUndefined();
  });

  it('names the header that carries a metadata key', () => {
    expect(workflowMetadataHeader('Private')).toBe('x-manifest-metadata-private');
  });

  it('compares a condition value without regard to case or spaces', () => {
    const equals = { operator: 'equals', value: 'true' } as const;
    expect(evaluateWorkflowCondition(equals, ' True ')).toBe(true);
    expect(evaluateWorkflowCondition(equals, 'false')).toBe(false);
    expect(evaluateWorkflowCondition(equals, undefined)).toBe(false);
  });

  it('supports "contains" and "is set"', () => {
    const contains = { operator: 'contains', value: 'PRO' } as const;
    expect(evaluateWorkflowCondition(contains, 'team-pro-eu')).toBe(true);
    expect(evaluateWorkflowCondition(contains, 'free')).toBe(false);
    expect(evaluateWorkflowCondition({ operator: 'contains', value: '' }, 'anything')).toBe(false);
    const exists = { operator: 'exists', value: '' } as const;
    expect(evaluateWorkflowCondition(exists, 'x')).toBe(true);
    expect(evaluateWorkflowCondition(exists, '  ')).toBe(false);
    expect(evaluateWorkflowCondition(exists, undefined)).toBe(false);
  });
});

describe('workflow templates', () => {
  it('starts every harness with one model after the request', () => {
    const definition = createDefaultWorkflow(ROUTE);
    expect(definition.nodes.map((node) => node.type)).toEqual(['start', 'inference']);
    expect(definition.nodes[0]?.outputs.next).toBe('standard');
    expect(workflowIssues(definition)).toEqual([]);
  });

  it('builds the privacy flow: mark first, then the classifier', () => {
    const definition = complete();
    const marked = findWorkflowNode(definition, 'already-private');
    const check = findWorkflowNode(definition, 'privacy-check');
    expect(marked?.outputs).toEqual({ true: 'private', false: 'privacy-check' });
    expect(check?.outputs).toEqual({ yes: 'private', no: 'standard' });
    const privateModel = findWorkflowNode(definition, 'private');
    expect(privateModel?.type === 'inference' && privateModel.metadata).toEqual({
      private: 'true',
    });
    expect(workflowIssues(definition)).toEqual([]);
  });

  it('creates steps with open branches and safe defaults', () => {
    expect(createConditionNode('a').outputs).toEqual({ true: null, false: null });
    const classifier = createClassifierNode('b');
    expect(classifier.outputs).toEqual({ yes: null, no: null });
    expect(classifier.onError).toBe('yes');
    expect(classifier.threshold).toBe(WORKFLOW_LIMITS.thresholdDefault);
    expect(classifier.threshold).toBe(0.13);
    expect(classifier.questions).toHaveLength(3);
    expect(classifier.instruction).toBe('Apply a low tolerance threshold.');
    expect(createInferenceNode('c', null)).toMatchObject({
      route: null,
      metadata: {},
      outputs: {},
    });
  });
});

describe('workflowIssues', () => {
  it('asks for a model on every step that needs one', () => {
    const issues = workflowIssues(
      createPrivacyWorkflow({ standard: null, private: null, classifier: null }),
    );
    expect(issues.map((issue) => `${issue.nodeId}:${issue.code}`)).toEqual([
      'privacy-check:missing_model',
      'private:missing_model',
      'standard:missing_model',
    ]);
    expect(issues[0]?.message).toBe('Private matter?: choose the model that answers');
  });

  it('reports open branches, including a request with nothing after it', () => {
    const definition = complete();
    findWorkflowNode(definition, 'request')!.outputs.next = null;
    findWorkflowNode(definition, 'privacy-check')!.outputs.yes = null;
    const issues = workflowIssues(definition).filter((issue) => issue.code === 'dangling_output');
    expect(issues).toEqual([
      expect.objectContaining({ nodeId: 'request', port: 'next' }),
      expect.objectContaining({ nodeId: 'privacy-check', port: 'yes' }),
    ]);
    expect(issues[0]?.message).toBe('Request: add a step after it');
    expect(issues[1]?.message).toBe('Private matter?: connect the "yes" branch');
  });

  it('reports an If step that is not set up, and an AI check without a question', () => {
    const definition = complete();
    const condition = findWorkflowNode(definition, 'already-private');
    const classifier = findWorkflowNode(definition, 'privacy-check');
    if (condition?.type !== 'condition' || classifier?.type !== 'classifier') throw new Error('?');
    condition.key = '';
    condition.value = '';
    condition.label = '';
    classifier.questions = [];
    expect(workflowIssues(definition).map((issue) => issue.code)).toEqual([
      'missing_key',
      'missing_value',
      'missing_question',
    ]);
    expect(workflowIssues(definition)[0]?.message).toBe('If: choose which metadata to check');
    condition.operator = 'exists';
    condition.key = 'private';
    expect(workflowIssues(definition).map((issue) => issue.code)).toEqual(['missing_question']);
  });
});
