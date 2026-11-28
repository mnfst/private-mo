import {
  evaluateWorkflowCondition,
  findWorkflowNode,
  type ModelRoute,
  type WorkflowClassifierNode,
  type WorkflowConditionNode,
  type WorkflowDefinition,
  type WorkflowInferenceNode,
  type WorkflowNode,
  type WorkflowRunResult,
  type WorkflowTraceDetail,
  type WorkflowTraceStep,
} from 'manifest-shared';

/** What a workflow can read from a request. */
export interface WorkflowInput {
  metadata: Record<string, string>;
  headers: Record<string, string>;
  /** Text of the last user message; empty when there is none. */
  message: string;
}

/** A classifier step whose model has been chosen. */
export type RoutedClassifierNode = WorkflowClassifierNode & { route: ModelRoute };

/** What the classifier answered: the highest "yes" probability, and the one of each question. */
export interface WorkflowClassification {
  score: number;
  scores?: number[];
}

/** Asks the classifier model the step's yes/no questions about a message. */
export type WorkflowClassify = (
  node: RoutedClassifierNode,
  message: string,
) => Promise<WorkflowClassification>;

interface StepOutcome {
  output: string;
  detail: WorkflowTraceDetail;
}

const TIMED_OUT = Symbol('workflow-classifier-timeout');
const FAILURE_REASON_RE = /^[a-z0-9_]{1,40}$/;

function runCondition(node: WorkflowConditionNode, input: WorkflowInput): StepOutcome {
  const actual = node.source === 'metadata' ? input.metadata[node.key] : input.headers[node.key];
  const matched = evaluateWorkflowCondition(node, actual);
  return {
    output: matched ? 'true' : 'false',
    detail: { source: node.source, key: node.key, actual: actual ?? null, matched },
  };
}

/** Only short machine tokens reach the trace, never a raw error message. */
function failureReason(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  return FAILURE_REASON_RE.test(message) ? message : 'error';
}

async function waitForScore(
  node: RoutedClassifierNode,
  message: string,
  classify: WorkflowClassify,
): Promise<WorkflowClassification> {
  const call = Promise.resolve().then(() => classify(node, message));
  // The call is never aborted on timeout: a cold classifier keeps warming up
  // behind it. Swallow its late rejection so it cannot crash the process.
  call.catch(() => undefined);
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<typeof TIMED_OUT>((resolve) => {
    timer = setTimeout(() => resolve(TIMED_OUT), node.timeoutMs);
  });
  try {
    const outcome = await Promise.race([call, timeout]);
    if (outcome === TIMED_OUT) throw new Error('timeout');
    const score = outcome.score;
    if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 1) {
      throw new Error('unreadable');
    }
    return outcome;
  } finally {
    clearTimeout(timer);
  }
}

async function runClassifier(
  node: WorkflowClassifierNode,
  input: WorkflowInput,
  classify: WorkflowClassify,
): Promise<StepOutcome> {
  const base = { threshold: node.threshold, model: node.route?.model ?? null };
  if (input.message === '') {
    return {
      output: 'no',
      detail: { ...base, score: null, verdict: 'no', failed: null, skipped: 'empty_message' },
    };
  }
  try {
    const route = node.route;
    if (!route) throw new Error('no_model');
    const { score, scores } = await waitForScore({ ...node, route }, input.message, classify);
    const verdict = score > node.threshold ? 'yes' : 'no';
    const detail: WorkflowTraceDetail = { ...base, score, verdict, failed: null };
    if (scores) detail.scores = scores.map((s) => s.toFixed(3)).join(', ');
    return { output: verdict, detail };
  } catch (error) {
    return {
      output: node.onError,
      detail: { ...base, score: null, verdict: node.onError, failed: failureReason(error) },
    };
  }
}

async function runStep(
  node: Exclude<WorkflowNode, WorkflowInferenceNode>,
  input: WorkflowInput,
  classify: WorkflowClassify,
): Promise<StepOutcome> {
  if (node.type === 'start') return { output: 'next', detail: {} };
  if (node.type === 'condition') return runCondition(node, input);
  return runClassifier(node, input, classify);
}

function traceStep(
  node: WorkflowNode,
  output: string | null,
  detail: WorkflowTraceDetail,
  startedAt: number,
): WorkflowTraceStep {
  return {
    nodeId: node.id,
    type: node.type,
    label: node.label,
    output,
    durationMs: Date.now() - startedAt,
    detail,
  };
}

/**
 * Walks one path through the workflow, from the request step to the model
 * that will serve the request. Pure: the only side effect is the `classify`
 * callback. Never throws; a walk that cannot finish reports `error`.
 */
export async function runWorkflow(
  definition: WorkflowDefinition,
  input: WorkflowInput,
  classify: WorkflowClassify,
): Promise<WorkflowRunResult> {
  const startedAt = Date.now();
  const steps: WorkflowTraceStep[] = [];
  const finish = (partial: Partial<WorkflowRunResult>): WorkflowRunResult => ({
    steps,
    inferenceNodeId: null,
    route: null,
    metadata: {},
    error: null,
    ...partial,
    durationMs: Date.now() - startedAt,
  });

  let node = findWorkflowNode(definition, definition.start);
  if (!node) return finish({ error: 'The workflow has no request step.' });

  for (let count = 0; count <= definition.nodes.length; count++) {
    const stepStartedAt = Date.now();
    if (node.type === 'inference') {
      const detail = { provider: node.route?.provider ?? null, model: node.route?.model ?? null };
      steps.push(traceStep(node, null, detail, stepStartedAt));
      return finish({
        inferenceNodeId: node.id,
        route: node.route,
        metadata: { ...node.metadata },
      });
    }
    const { output, detail } = await runStep(node, input, classify);
    steps.push(traceStep(node, output, detail, stepStartedAt));
    const next = findWorkflowNode(definition, node.outputs[output]);
    if (!next) {
      const name = node.label || node.id;
      return finish({ error: `The "${output}" branch of "${name}" is not connected to a step.` });
    }
    node = next;
  }
  return finish({ error: 'The workflow did not reach a model.' });
}
