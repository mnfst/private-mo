import type { ModelRoute } from './model-route';

/**
 * Request workflow (proof of concept).
 *
 * A workflow is a small graph that decides, per request, which model serves
 * it. A request walks one path from the start node to an inference node:
 * condition and classifier nodes pick a branch, the inference node names the
 * model. Nothing runs after the inference node.
 */
export const WORKFLOW_VERSION = 1 as const;
export const WORKFLOW_MAX_NODES = 24;

/** Request/response header carrying one metadata entry: `x-manifest-metadata-<key>`. */
export const WORKFLOW_METADATA_HEADER_PREFIX = 'x-manifest-metadata-';

export const WORKFLOW_NODE_TYPES = ['start', 'condition', 'classifier', 'inference'] as const;
export type WorkflowNodeType = (typeof WORKFLOW_NODE_TYPES)[number];

export const WORKFLOW_CONDITION_SOURCES = ['metadata', 'header'] as const;
export type WorkflowConditionSource = (typeof WORKFLOW_CONDITION_SOURCES)[number];

export const WORKFLOW_CONDITION_OPERATORS = ['equals', 'contains', 'exists'] as const;
export type WorkflowConditionOperator = (typeof WORKFLOW_CONDITION_OPERATORS)[number];

export const WORKFLOW_CLASSIFIER_FAILURE_OUTPUTS = ['yes', 'no'] as const;
export type WorkflowClassifierFailureOutput = (typeof WORKFLOW_CLASSIFIER_FAILURE_OUTPUTS)[number];

/** Output ports per node type, in display order (the first one is the top branch). */
export const WORKFLOW_PORTS: Record<WorkflowNodeType, readonly string[]> = {
  start: ['next'],
  condition: ['true', 'false'],
  classifier: ['yes', 'no'],
  inference: [],
};

/**
 * Port that keeps the existing downstream path when a node is inserted on an
 * edge or removed from the graph: the "otherwise, carry on" branch.
 */
export const WORKFLOW_PASSTHROUGH_PORT: Record<WorkflowNodeType, string | null> = {
  start: 'next',
  condition: 'false',
  classifier: 'no',
  inference: null,
};

interface WorkflowNodeBase {
  id: string;
  label: string;
  /** Target node id per output port; null while the branch is not connected. */
  outputs: Record<string, string | null>;
}

export interface WorkflowStartNode extends WorkflowNodeBase {
  type: 'start';
}

export interface WorkflowConditionNode extends WorkflowNodeBase {
  type: 'condition';
  source: WorkflowConditionSource;
  key: string;
  operator: WorkflowConditionOperator;
  value: string;
}

export interface WorkflowClassifierNode extends WorkflowNodeBase {
  type: 'classifier';
  /** Model that answers the question with yes or no. */
  route: ModelRoute | null;
  /**
   * Yes/no questions about the message, asked in parallel. The step answers
   * "yes" when the highest score of any of them is above the threshold.
   */
  questions: string[];
  /** Context and strictness given to the classifier. */
  instruction: string;
  /** The "yes" branch is taken when the score is above this value (0 to 1). */
  threshold: number;
  timeoutMs: number;
  /** Branch taken when the classifier fails or times out. */
  onError: WorkflowClassifierFailureOutput;
}

export interface WorkflowInferenceNode extends WorkflowNodeBase {
  type: 'inference';
  route: ModelRoute | null;
  /** Returned with the response so the caller can send it back on the next turn. */
  metadata: Record<string, string>;
}

export type WorkflowNode =
  WorkflowStartNode | WorkflowConditionNode | WorkflowClassifierNode | WorkflowInferenceNode;

export interface WorkflowDefinition {
  version: typeof WORKFLOW_VERSION;
  start: string;
  nodes: WorkflowNode[];
}

export type WorkflowTraceDetail = Record<string, string | number | boolean | null>;

export interface WorkflowTraceStep {
  nodeId: string;
  type: WorkflowNodeType;
  label: string;
  /** Port taken out of the node; null on the inference node that ends the path. */
  output: string | null;
  durationMs: number;
  detail: WorkflowTraceDetail;
}

export interface WorkflowRunResult {
  steps: WorkflowTraceStep[];
  /** Inference node the request ended on; null when the walk failed. */
  inferenceNodeId: string | null;
  route: ModelRoute | null;
  /** Metadata returned to the caller with the response. */
  metadata: Record<string, string>;
  durationMs: number;
  error: string | null;
}

export const WORKFLOW_ISSUE_CODES = [
  'dangling_output',
  'missing_model',
  'missing_key',
  'missing_value',
  'missing_question',
] as const;
export type WorkflowIssueCode = (typeof WORKFLOW_ISSUE_CODES)[number];

/** Something that must be fixed before a workflow can be switched on. */
export interface WorkflowIssue {
  nodeId: string;
  port: string | null;
  code: WorkflowIssueCode;
  message: string;
}

/** `GET/PUT /api/v1/routing/:agentName/workflow` */
export interface WorkflowState {
  enabled: boolean;
  /** False while the definition is the generated default that was never saved. */
  saved: boolean;
  definition: WorkflowDefinition;
  issues: WorkflowIssue[];
  updated_at: string | null;
}

/** `POST /api/v1/routing/:agentName/workflow/test` */
export interface WorkflowTestInput {
  definition?: WorkflowDefinition;
  message: string;
  metadata?: Record<string, string>;
  headers?: Record<string, string>;
}

/** `GET /api/v1/routing/:agentName/workflow/runs` */
export interface WorkflowRunRecord {
  id: string;
  created_at: string;
  request_id: string | null;
  result: WorkflowRunResult;
}

export function findWorkflowNode(
  definition: WorkflowDefinition,
  id: string | null | undefined,
): WorkflowNode | undefined {
  if (!id) return undefined;
  return definition.nodes.find((node) => node.id === id);
}

export function workflowMetadataHeader(key: string): string {
  return `${WORKFLOW_METADATA_HEADER_PREFIX}${key.toLowerCase()}`;
}

/** Trimmed, case-insensitive comparison: `True` and ` true ` both match `true`. */
export function evaluateWorkflowCondition(
  node: Pick<WorkflowConditionNode, 'operator' | 'value'>,
  actual: string | undefined,
): boolean {
  const left = (actual ?? '').trim().toLowerCase();
  if (node.operator === 'exists') return left.length > 0;
  const right = node.value.trim().toLowerCase();
  if (node.operator === 'contains') return right.length > 0 && left.includes(right);
  return left === right;
}

export const WORKFLOW_OVERVIEW_RANGES = ['24h', '7d', '30d'] as const;
export type WorkflowOverviewRange = (typeof WORKFLOW_OVERVIEW_RANGES)[number];

/** One request in the Overview's "Recent decisions" list. Never carries message text. */
export interface WorkflowDecision {
  id: string;
  created_at: string;
  request_id: string | null;
  route: 'private' | 'normal';
  /** Highest privacy-check score, null when the check did not run or failed. */
  score: number | null;
  threshold: number | null;
  /** The privacy question with the highest score, when the check answered yes. */
  question: string | null;
  model: string | null;
  durationMs: number;
  failed: string | null;
}

/** `GET /api/v1/routing/:agentName/workflow/overview?range=` */
export interface WorkflowOverview {
  range: WorkflowOverviewRange;
  totals: {
    requests: number;
    private: number;
    /** Median time the privacy check added, in ms; null without a check. */
    medianCheckMs: number | null;
    /** Privacy checks that timed out or failed and took their fallback branch. */
    checkFailures: number;
  };
  /** Bucketed counts, oldest first: hourly for 24h, daily otherwise. */
  series: { bucket: string; normal: number; private: number }[];
  /** How often each privacy question was the reason a request went private. */
  questions: { question: string; count: number }[];
  recent: WorkflowDecision[];
}
