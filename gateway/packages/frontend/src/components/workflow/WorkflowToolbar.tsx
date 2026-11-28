import { For, Show, type Component } from 'solid-js';
import type { WorkflowIssue } from 'manifest-shared';
import { IconAlert } from './icons.js';

interface Props {
  enabled: boolean;
  dirty: boolean;
  /** True once the workflow has been saved at least once. */
  saved: boolean;
  saving: boolean;
  issues: WorkflowIssue[];
  onSave: () => void;
  onDiscard: () => void;
  onIssue: (nodeId: string) => void;
}

const MAX_ISSUES_SHOWN = 3;

const ToolbarStatus: Component<Pick<Props, 'enabled' | 'dirty'>> = (props) => (
  <div class="wf-toolbar__left">
    <span class="wf-status" classList={{ 'wf-status--on': props.enabled }}>
      <span class="wf-status__dot" />
      {props.enabled ? 'Running' : 'Not running'}
    </span>
    <Show when={props.dirty}>
      <span class="wf-status wf-status--draft">Unsaved changes</span>
    </Show>
  </div>
);

const ToolbarActions: Component<Props> = (props) => (
  <div class="wf-toolbar__right">
    <Show when={props.dirty && props.saved}>
      <button type="button" class="btn btn--ghost btn--sm" onClick={props.onDiscard}>
        Discard
      </button>
    </Show>
    <button
      type="button"
      class="btn btn--sm"
      classList={{ 'btn--primary': props.dirty, 'btn--outline': !props.dirty }}
      disabled={!props.dirty || props.saving}
      onClick={props.onSave}
    >
      {props.saving ? 'Saving…' : 'Save'}
    </button>
  </div>
);

/** What is left to finish before the workflow can run. */
const IssuesBar: Component<Pick<Props, 'issues' | 'onIssue'>> = (props) => (
  <div class="wf-issues" role="status">
    <IconAlert size={15} />
    <span class="wf-issues__label">To finish:</span>
    <For each={props.issues.slice(0, MAX_ISSUES_SHOWN)}>
      {(issue) => (
        <button type="button" class="wf-issues__item" onClick={() => props.onIssue(issue.nodeId)}>
          {issue.message}
        </button>
      )}
    </For>
    <Show when={props.issues.length > MAX_ISSUES_SHOWN}>
      <span class="wf-issues__more">+{props.issues.length - MAX_ISSUES_SHOWN} more</span>
    </Show>
  </div>
);

/** Status and Save above the canvas, plus what is left to finish. */
const WorkflowToolbar: Component<Props> = (props) => (
  <>
    <header class="wf-toolbar">
      <ToolbarStatus enabled={props.enabled} dirty={props.dirty} />
      <ToolbarActions {...props} />
    </header>
    <Show when={props.issues.length > 0}>
      <IssuesBar issues={props.issues} onIssue={props.onIssue} />
    </Show>
  </>
);

export default WorkflowToolbar;
