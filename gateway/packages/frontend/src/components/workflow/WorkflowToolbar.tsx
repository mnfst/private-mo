import { For, Show, type Component } from 'solid-js';
import type { WorkflowIssue } from 'manifest-shared';
import { IconAlert, IconCode, IconWand } from './icons.js';

interface Props {
  enabled: boolean;
  dirty: boolean;
  /** True once the workflow has been saved at least once. */
  saved: boolean;
  saving: boolean;
  issues: WorkflowIssue[];
  onSave: () => void;
  onDiscard: () => void;
  onToggle: () => void;
  onTemplate: () => void;
  onConnect: () => void;
  onIssue: (nodeId: string) => void;
}

const MAX_ISSUES_SHOWN = 3;

const ToolbarHeading: Component<Pick<Props, 'enabled' | 'dirty'>> = (props) => (
  <div class="wf-toolbar__left">
    <div class="wf-toolbar__heading">
      <h2 class="wf-toolbar__title">Workflow</h2>
      <span class="wf-status" classList={{ 'wf-status--on': props.enabled }}>
        <span class="wf-status__dot" />
        {props.enabled ? 'On' : 'Off'}
      </span>
      <Show when={props.dirty}>
        <span class="wf-status wf-status--draft">Unsaved changes</span>
      </Show>
    </div>
    <p class="wf-toolbar__desc">
      <Show
        when={props.enabled}
        fallback="Decide, step by step, which model answers each request. While it is off, requests follow the Routing tab."
      >
        Every request to this harness follows these steps. The model named in the request is
        ignored.
      </Show>
    </p>
  </div>
);

const ActiveSwitch: Component<Pick<Props, 'enabled' | 'saving' | 'onToggle'>> = (props) => (
  <span class="wf-toolbar__switch">
    <span id="wf-active-label">Active</span>
    <button
      type="button"
      class="settings-switch"
      classList={{ 'settings-switch--on': props.enabled }}
      role="switch"
      aria-checked={props.enabled}
      aria-labelledby="wf-active-label"
      disabled={props.saving}
      onClick={props.onToggle}
    >
      <span class="settings-switch__track">
        <span class="settings-switch__thumb" />
      </span>
    </button>
  </span>
);

const ToolbarActions: Component<Props> = (props) => (
  <div class="wf-toolbar__right">
    <button type="button" class="btn btn--ghost btn--sm" onClick={props.onConnect}>
      <IconCode size={14} />
      <span>Connect your app</span>
    </button>
    <button type="button" class="btn btn--ghost btn--sm" onClick={props.onTemplate}>
      <IconWand size={14} />
      <span>Privacy template</span>
    </button>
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
    <ActiveSwitch enabled={props.enabled} saving={props.saving} onToggle={props.onToggle} />
  </div>
);

/** What is left to finish before the workflow can be switched on. */
const IssuesBar: Component<Pick<Props, 'issues' | 'onIssue'>> = (props) => (
  <div class="wf-issues" role="status">
    <IconAlert size={15} />
    <span class="wf-issues__label">To finish before switching on:</span>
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

/** Title, status and actions above the canvas, plus what is left to finish. */
const WorkflowToolbar: Component<Props> = (props) => (
  <>
    <header class="wf-toolbar">
      <ToolbarHeading enabled={props.enabled} dirty={props.dirty} />
      <ToolbarActions {...props} />
    </header>
    <Show when={props.issues.length > 0}>
      <IssuesBar issues={props.issues} onIssue={props.onIssue} />
    </Show>
  </>
);

export default WorkflowToolbar;
