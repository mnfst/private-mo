import type {
  WorkflowDefinition,
  WorkflowOverview,
  WorkflowOverviewRange,
  WorkflowRunRecord,
  WorkflowRunResult,
  WorkflowState,
  WorkflowTestInput,
} from 'manifest-shared';
import { fetchJson, fetchMutate, routingPath } from './core.js';

export type {
  WorkflowDefinition,
  WorkflowOverview,
  WorkflowOverviewRange,
  WorkflowRunRecord,
  WorkflowRunResult,
  WorkflowState,
  WorkflowTestInput,
};

const JSON_HEADERS = { 'Content-Type': 'application/json' };

/** The harness's request workflow. Never cached: the canvas edits what it reads. */
export function getWorkflow(agentName: string) {
  return fetchJson<WorkflowState>(routingPath(agentName, 'workflow'), undefined, { cache: false });
}

export function saveWorkflow(agentName: string, definition: WorkflowDefinition, enabled: boolean) {
  return fetchMutate<WorkflowState>(routingPath(agentName, 'workflow'), {
    method: 'PUT',
    headers: JSON_HEADERS,
    body: JSON.stringify({ definition, enabled }),
  });
}

/** Runs the steps before the model on a sample message. The model itself is not called. */
export function testWorkflow(agentName: string, input: WorkflowTestInput) {
  return fetchMutate<WorkflowRunResult>(routingPath(agentName, 'workflow/test'), {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export function getWorkflowRuns(agentName: string, limit = 20) {
  return fetchJson<WorkflowRunRecord[]>(
    routingPath(agentName, 'workflow/runs'),
    { limit: String(limit) },
    { cache: false },
  );
}

/** Dashboard Overview: requests, private share and recent decisions. Never cached. */
export function getWorkflowOverview(agentName: string, range: WorkflowOverviewRange) {
  return fetchJson<WorkflowOverview>(
    routingPath(agentName, 'workflow/overview'),
    { range },
    { cache: false },
  );
}
