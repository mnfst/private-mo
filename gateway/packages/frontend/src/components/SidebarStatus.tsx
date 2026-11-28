import { A } from '@solidjs/router';
import { createResource, For, Show, type Component } from 'solid-js';
import { getWorkflow } from '../services/api/workflow.js';
import { harnessPath, primaryHarness } from '../services/primary-harness.js';
import { workflowHealth } from '../services/workflow-health.js';

/** Three dots in the sidebar: is the privacy route ready? Links to the Workflow page. */
const SidebarStatus: Component = () => {
  // A failed lookup reads as "nothing ready" rather than an error.
  const [state] = createResource(primaryHarness, (name) =>
    getWorkflow(name).catch(() => null),
  );
  const checks = () => workflowHealth(state());

  return (
    <Show when={state.state === 'ready'}>
      <A href={harnessPath('/workflow')} class="sidebar-status" aria-label="Privacy route status">
        <For each={checks()}>
          {(check) => (
            <span class="sidebar-status__row">
              <span
                class="sidebar-status__dot"
                classList={{ 'sidebar-status__dot--ok': check.ok }}
                aria-hidden="true"
              />
              <span>{check.label}</span>
              <span class="sr-only">{check.ok ? 'yes' : 'no'}</span>
            </span>
          )}
        </For>
      </A>
    </Show>
  );
};

export default SidebarStatus;
