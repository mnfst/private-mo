import type {
  ModelRoute,
  WorkflowConditionNode,
  WorkflowNode,
  WorkflowNodeType,
  WorkflowRunResult,
  WorkflowTraceStep,
} from 'manifest-shared';
import type { AvailableModel } from './api.js';
import { stripCustomPrefix } from './routing-utils.js';

export const NODE_KIND_LABELS: Record<WorkflowNodeType, string> = {
  start: 'Request',
  condition: 'If',
  classifier: 'AI check',
  inference: 'Model',
};

export const NODE_KIND_HINTS: Record<WorkflowNodeType, string> = {
  start: 'Every request sent to this harness starts here.',
  condition: 'Take one branch or the other, based on what the request carries.',
  classifier: 'Ask a model a yes/no question about the last user message.',
  inference: 'The model that answers the request.',
};

const OPERATOR_WORDS: Record<WorkflowConditionNode['operator'], string> = {
  equals: '=',
  contains: 'contains',
  exists: 'is set',
};

export function conditionSummary(node: WorkflowConditionNode): string {
  if (node.key === '') return 'Not set up yet';
  const left = node.source === 'header' ? `header ${node.key}` : node.key;
  if (node.operator === 'exists') return `${left} ${OPERATOR_WORDS.exists}`;
  return `${left} ${OPERATOR_WORDS[node.operator]} ${node.value || '…'}`;
}

function sameProvider(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** Display name of the model a route points to, falling back to its id. */
export function routeModelLabel(route: ModelRoute | null, models: AvailableModel[]): string {
  if (!route) return 'Choose a model';
  const exact = models.find(
    (m) => m.model_name === route.model && sameProvider(m.provider, route.provider),
  );
  const match = exact ?? models.find((m) => m.model_name === route.model);
  return match?.display_name || stripCustomPrefix(route.model);
}

export function nodeSummary(node: WorkflowNode, models: AvailableModel[]): string {
  if (node.type === 'start') return 'Every request';
  if (node.type === 'condition') return conditionSummary(node);
  return routeModelLabel(node.route, models);
}

/** Short outcome shown on a step after a run, e.g. "0.93 → yes". */
export function stepOutcome(step: WorkflowTraceStep | undefined): string | null {
  if (!step || step.type !== 'classifier') return null;
  const { failed, skipped, score } = step.detail;
  if (typeof failed === 'string') return `${failed.replace(/_/g, ' ')} → ${step.output}`;
  if (typeof skipped === 'string') return `skipped → ${step.output}`;
  if (typeof score === 'number') return `${score.toFixed(2)} → ${step.output}`;
  return step.output;
}

export function stepFailed(step: WorkflowTraceStep | undefined): boolean {
  return typeof step?.detail.failed === 'string';
}

/** One line describing where a run ended. */
export function runSummary(result: WorkflowRunResult, models: AvailableModel[]): string {
  if (result.error) return result.error;
  const last = result.steps[result.steps.length - 1];
  const name = last?.label || NODE_KIND_LABELS.inference;
  return `${name} · ${routeModelLabel(result.route, models)}`;
}

export function formatMs(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}

/** When a request ran: the time for today, the day and time otherwise. */
export function formatRunTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString('en-GB', { hour12: false });
  if (date.toDateString() === now.toDateString()) return time;
  const day = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${day}, ${time.slice(0, 5)}`;
}
