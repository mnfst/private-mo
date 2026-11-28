import { For, Show, type Component, type JSX } from 'solid-js';
import {
  WORKFLOW_PORTS,
  type WorkflowNode,
  type WorkflowNodeType,
  type WorkflowTraceStep,
} from 'manifest-shared';
import type { AvailableModel, CustomProviderData } from '../../services/api.js';
import {
  NODE_KIND_LABELS,
  nodeSummary,
  stepFailed,
  stepOutcome,
} from '../../services/workflow-display.js';
import { portOffset, type LayoutItem } from '../../services/workflow-layout.js';
import { routeIcon } from './RouteLabel.js';
import { IconAlert, IconBranch, IconCheck, IconRequest, IconShield, IconTag } from './icons.js';

interface Props {
  node: WorkflowNode;
  item: LayoutItem;
  selected: boolean;
  issues: number;
  traced: boolean;
  step?: WorkflowTraceStep;
  models: AvailableModel[];
  customProviders: CustomProviderData[];
  onSelect: (id: string) => void;
}

const KIND_ICONS: Record<Exclude<WorkflowNodeType, 'inference'>, () => JSX.Element> = {
  start: () => <IconRequest size={18} />,
  condition: () => <IconBranch size={18} />,
  classifier: () => <IconShield size={18} />,
};

function nodeTitle(node: WorkflowNode): string {
  return node.label || NODE_KIND_LABELS[node.type];
}

/** Name, one-line summary and, for a model, the marks it returns. */
const NodeText: Component<{ node: WorkflowNode; models: AvailableModel[] }> = (props) => {
  const metadata = () =>
    props.node.type === 'inference' ? Object.entries(props.node.metadata) : [];
  const needsModel = () =>
    (props.node.type === 'inference' || props.node.type === 'classifier') && !props.node.route;
  return (
    <span class="wf-node__text">
      <span class="wf-node__title">{nodeTitle(props.node)}</span>
      <span class="wf-node__sub" classList={{ 'wf-node__sub--todo': needsModel() }}>
        {nodeSummary(props.node, props.models)}
      </span>
      <Show when={metadata().length > 0}>
        <span class="wf-node__tags">
          <For each={metadata()}>
            {([key, value]) => (
              <span class="wf-node__tag">
                <IconTag size={10} />
                {key}={value}
              </span>
            )}
          </For>
        </span>
      </Show>
    </span>
  );
};

/** The dots connectors attach to: one in, one per output. */
const NodeHandles: Component<{ node: WorkflowNode }> = (props) => (
  <>
    <Show when={props.node.type !== 'start'}>
      <span class="wf-node__handle wf-node__handle--in" />
    </Show>
    <For each={[...WORKFLOW_PORTS[props.node.type]]}>
      {(port) => (
        <span
          class="wf-node__handle wf-node__handle--out"
          style={{ top: `${portOffset(props.node, port)}px` }}
        />
      )}
    </For>
    <Show when={props.node.type === 'inference'}>
      <span class="wf-node__handle wf-node__handle--out" style={{ top: '50%' }} />
    </Show>
  </>
);

/** What needs attention on a step, or how it went in the run being shown. */
const NodeStatus: Component<Pick<Props, 'issues' | 'traced' | 'step'>> = (props) => (
  <>
    <Show when={props.issues > 0 && !props.traced}>
      <span class="wf-node__badge wf-node__badge--issue" title="Needs attention">
        <IconAlert size={11} />
      </span>
    </Show>
    <Show when={props.traced}>
      <span
        class="wf-node__badge wf-node__badge--ok"
        classList={{ 'wf-node__badge--warn': stepFailed(props.step) }}
      >
        <Show when={stepFailed(props.step)} fallback={<IconCheck size={11} />}>
          <IconAlert size={11} />
        </Show>
      </span>
    </Show>
    <Show when={stepOutcome(props.step)}>
      {(text) => (
        <span
          class="wf-node__outcome"
          classList={{ 'wf-node__outcome--warn': stepFailed(props.step) }}
        >
          {text()}
        </span>
      )}
    </Show>
  </>
);

/** One step on the canvas. */
const WorkflowNodeCard: Component<Props> = (props) => {
  const tile = (): JSX.Element => {
    const node = props.node;
    if (node.type === 'inference') return routeIcon(node.route, props.customProviders, 22);
    return KIND_ICONS[node.type]();
  };

  return (
    <button
      type="button"
      class={`wf-node wf-node--${props.node.type}`}
      classList={{
        'wf-node--selected': props.selected,
        'wf-node--traced': props.traced,
        'wf-node--issue': props.issues > 0,
      }}
      style={{
        left: `${props.item.x}px`,
        top: `${props.item.y}px`,
        width: `${props.item.width}px`,
        height: `${props.item.height}px`,
      }}
      aria-pressed={props.selected}
      aria-label={`${NODE_KIND_LABELS[props.node.type]}: ${nodeTitle(props.node)}`}
      data-node-id={props.node.id}
      onClick={(event) => {
        event.stopPropagation();
        props.onSelect(props.node.id);
      }}
    >
      <span class="wf-node__tile">{tile()}</span>
      <NodeText node={props.node} models={props.models} />
      <NodeHandles node={props.node} />
      <NodeStatus issues={props.issues} traced={props.traced} step={props.step} />
    </button>
  );
};

export default WorkflowNodeCard;
