import type { ModelRoute } from './model-route';
import { WORKFLOW_LIMITS } from './workflow-validate';
import {
  WORKFLOW_PORTS,
  WORKFLOW_VERSION,
  type WorkflowClassifierNode,
  type WorkflowConditionNode,
  type WorkflowDefinition,
  type WorkflowInferenceNode,
  type WorkflowIssue,
  type WorkflowNode,
  type WorkflowNodeType,
} from './workflow';

export const WORKFLOW_PRIVATE_KEY = 'private';
export const WORKFLOW_PRIVATE_VALUE = 'true';

/** The three checks of the privacy policy: health, emotional state, harm. */
export const WORKFLOW_DEFAULT_QUESTIONS: readonly string[] = [
  'Does the user describe being sick, injured, or having a health problem or symptom?',
  'Does the user describe being sad, anxious, depressed, or emotionally unwell?',
  'Does the user describe being a victim of violence, abuse, or harassment?',
];
export const WORKFLOW_DEFAULT_INSTRUCTION = 'Apply a low tolerance threshold.';

/**
 * Models the default workflow looks for among the harness's connected
 * providers. A step whose model is not connected is left for the user to choose.
 */
export const WORKFLOW_DEFAULT_MODELS = {
  classifier: 'mistralai/Shieldstral-1.0-3B',
  standard: 'claude-opus',
  private: 'claude-opus',
} as const;

export const WORKFLOW_NODE_LABELS: Record<WorkflowNodeType, string> = {
  start: 'Request',
  condition: 'If',
  classifier: 'AI check',
  inference: 'Model',
};

function emptyOutputs(type: WorkflowNodeType): Record<string, string | null> {
  return Object.fromEntries(WORKFLOW_PORTS[type].map((port) => [port, null]));
}

export function createConditionNode(id: string): WorkflowConditionNode {
  return {
    id,
    type: 'condition',
    label: WORKFLOW_NODE_LABELS.condition,
    source: 'metadata',
    key: '',
    operator: 'equals',
    value: '',
    outputs: emptyOutputs('condition'),
  };
}

export function createClassifierNode(id: string): WorkflowClassifierNode {
  return {
    id,
    type: 'classifier',
    label: WORKFLOW_NODE_LABELS.classifier,
    route: null,
    questions: [...WORKFLOW_DEFAULT_QUESTIONS],
    instruction: WORKFLOW_DEFAULT_INSTRUCTION,
    threshold: WORKFLOW_LIMITS.thresholdDefault,
    timeoutMs: WORKFLOW_LIMITS.timeoutDefault,
    onError: 'yes',
    outputs: emptyOutputs('classifier'),
  };
}

export function createInferenceNode(id: string, route: ModelRoute | null): WorkflowInferenceNode {
  return {
    id,
    type: 'inference',
    label: WORKFLOW_NODE_LABELS.inference,
    route,
    metadata: {},
    outputs: emptyOutputs('inference'),
  };
}

/** The workflow every harness starts with: the request goes straight to one model. */
export function createDefaultWorkflow(route: ModelRoute | null): WorkflowDefinition {
  return {
    version: WORKFLOW_VERSION,
    start: 'request',
    nodes: [
      {
        id: 'request',
        type: 'start',
        label: WORKFLOW_NODE_LABELS.start,
        outputs: { next: 'standard' },
      },
      { ...createInferenceNode('standard', route), label: 'Standard model' },
    ],
  };
}

export interface PrivacyWorkflowRoutes {
  standard: ModelRoute | null;
  private: ModelRoute | null;
  classifier: ModelRoute | null;
}

/**
 * Privacy routing: a conversation already marked private goes straight to the
 * private model; otherwise the classifier decides, and the private model marks
 * the response so the caller sends the mark back on every later turn.
 */
export function createPrivacyWorkflow(routes: PrivacyWorkflowRoutes): WorkflowDefinition {
  const marked: WorkflowConditionNode = {
    ...createConditionNode('already-private'),
    label: 'Already private?',
    key: WORKFLOW_PRIVATE_KEY,
    value: WORKFLOW_PRIVATE_VALUE,
    outputs: { true: 'private', false: 'privacy-check' },
  };
  const check: WorkflowClassifierNode = {
    ...createClassifierNode('privacy-check'),
    label: 'Private matter?',
    route: routes.classifier,
    outputs: { yes: 'private', no: 'standard' },
  };
  const privateModel: WorkflowInferenceNode = {
    ...createInferenceNode('private', routes.private),
    label: 'Private model',
    metadata: { [WORKFLOW_PRIVATE_KEY]: WORKFLOW_PRIVATE_VALUE },
  };
  return {
    version: WORKFLOW_VERSION,
    start: 'request',
    nodes: [
      {
        id: 'request',
        type: 'start',
        label: WORKFLOW_NODE_LABELS.start,
        outputs: { next: marked.id },
      },
      marked,
      check,
      privateModel,
      { ...createInferenceNode('standard', routes.standard), label: 'Standard model' },
    ],
  };
}

function nodeName(node: WorkflowNode): string {
  return node.label || WORKFLOW_NODE_LABELS[node.type];
}

function configIssues(node: WorkflowNode): WorkflowIssue[] {
  const issue = (code: WorkflowIssue['code'], message: string): WorkflowIssue => ({
    nodeId: node.id,
    port: null,
    code,
    message: `${nodeName(node)}: ${message}`,
  });
  if (node.type === 'condition') {
    const issues: WorkflowIssue[] = [];
    if (node.key === '') issues.push(issue('missing_key', `choose which ${node.source} to check`));
    if (node.operator !== 'exists' && node.value === '') {
      issues.push(issue('missing_value', 'enter the value to compare with'));
    }
    return issues;
  }
  if (node.type === 'classifier') {
    const issues: WorkflowIssue[] = [];
    if (!node.route) issues.push(issue('missing_model', 'choose the model that answers'));
    if (node.questions.length === 0) {
      issues.push(issue('missing_question', 'write the question to ask'));
    }
    return issues;
  }
  if (node.type === 'inference' && !node.route) {
    return [issue('missing_model', 'choose a model')];
  }
  return [];
}

/** Everything that must be fixed before the workflow can be switched on. */
export function workflowIssues(definition: WorkflowDefinition): WorkflowIssue[] {
  const issues: WorkflowIssue[] = [];
  for (const node of definition.nodes) {
    issues.push(...configIssues(node));
    for (const port of WORKFLOW_PORTS[node.type]) {
      if (node.outputs[port]) continue;
      const branch = node.type === 'start' ? 'add a step after it' : `connect the "${port}" branch`;
      issues.push({
        nodeId: node.id,
        port,
        code: 'dangling_output',
        message: `${nodeName(node)}: ${branch}`,
      });
    }
  }
  return issues;
}
