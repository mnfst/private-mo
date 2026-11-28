import { For, Show, type Component } from 'solid-js';
import type { WorkflowRunRecord, WorkflowTraceStep } from 'manifest-shared';
import type { AvailableModel } from '../../services/api.js';
import {
  formatMs,
  formatRunTime,
  routeModelLabel,
  stepOutcome,
} from '../../services/workflow-display.js';

interface Props {
  runs: WorkflowRunRecord[];
  models: AvailableModel[];
  selectedId: string | null;
  onSelect: (run: WorkflowRunRecord | null) => void;
  onRefresh: () => void;
}

function decision(step: WorkflowTraceStep): string {
  const outcome = stepOutcome(step) ?? step.output ?? '';
  return `${step.label || step.type}: ${outcome}`;
}

/** The steps of a run that chose a branch. */
function decisions(run: WorkflowRunRecord): WorkflowTraceStep[] {
  return run.result.steps.filter((s) => s.type === 'condition' || s.type === 'classifier');
}

interface RowProps {
  run: WorkflowRunRecord;
  models: AvailableModel[];
  selected: boolean;
  onSelect: Props['onSelect'];
}

/** One request: when it ran, the branches it took, the model, how long the steps took. */
const RunRow: Component<RowProps> = (props) => (
  <button
    type="button"
    class="wf-run"
    classList={{ 'wf-run--selected': props.selected }}
    aria-pressed={props.selected}
    onClick={() => props.onSelect(props.selected ? null : props.run)}
  >
    <span class="wf-run__time">{formatRunTime(props.run.created_at)}</span>
    <span class="wf-run__path">
      <For each={decisions(props.run)}>
        {(step) => (
          <span
            class="wf-run__step"
            classList={{ 'wf-run__step--warn': typeof step.detail.failed === 'string' }}
          >
            {decision(step)}
          </span>
        )}
      </For>
    </span>
    <span class="wf-run__model">
      <Show when={!props.run.result.error} fallback={props.run.result.error}>
        {routeModelLabel(props.run.result.route, props.models)}
      </Show>
    </span>
    <span class="wf-run__duration">{formatMs(props.run.result.durationMs)}</span>
  </button>
);

/** The latest real requests and the path each one took. */
const WorkflowRuns: Component<Props> = (props) => (
  <section class="wf-runs" aria-label="Recent requests">
    <header class="wf-runs__header">
      <div>
        <h3 class="wf-runs__title">Recent requests</h3>
        <p class="wf-runs__hint">Select one to see the path it took on the canvas.</p>
      </div>
      <button type="button" class="btn btn--outline btn--sm" onClick={props.onRefresh}>
        Refresh
      </button>
    </header>
    <Show
      when={props.runs.length > 0}
      fallback={
        <p class="wf-runs__empty">
          No request has gone through this workflow yet. Switch it on and send one.
        </p>
      }
    >
      <ul class="wf-runs__list">
        <For each={props.runs}>
          {(run) => (
            <li>
              <RunRow
                run={run}
                models={props.models}
                selected={props.selectedId === run.id}
                onSelect={props.onSelect}
              />
            </li>
          )}
        </For>
      </ul>
    </Show>
  </section>
);

export default WorkflowRuns;
