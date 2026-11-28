import { For, Show, onCleanup, onMount, type Component, type JSX } from 'solid-js';
import type { WorkflowNode } from 'manifest-shared';
import type { AvailableModel } from '../../services/api.js';
import { routeModelLabel } from '../../services/workflow-display.js';
import type { AddableNodeType } from '../../services/workflow-graph.js';
import { IconBranch, IconLink, IconModel, IconShield } from './icons.js';

interface Props {
  x: number;
  y: number;
  /** A model ends a path, so it is only offered on a branch that leads nowhere yet. */
  allowModel: boolean;
  connectable: WorkflowNode[];
  models: AvailableModel[];
  onPick: (type: AddableNodeType) => void;
  onConnect: (nodeId: string) => void;
  onClose: () => void;
}

interface Choice {
  type: AddableNodeType;
  title: string;
  hint: string;
  icon: () => JSX.Element;
}

const CHOICES: Choice[] = [
  {
    type: 'condition',
    title: 'If',
    hint: 'Branch on metadata or a header',
    icon: () => <IconBranch size={16} />,
  },
  {
    type: 'classifier',
    title: 'AI check',
    hint: 'Ask a model a yes/no question',
    icon: () => <IconShield size={16} />,
  },
  {
    type: 'inference',
    title: 'Model',
    hint: 'Answer with this model',
    icon: () => <IconModel size={16} />,
  },
];

interface ItemProps {
  tile: string;
  icon: JSX.Element;
  title: string;
  hint: string;
  onClick: () => void;
}

const MenuItem: Component<ItemProps> = (props) => (
  <button type="button" role="menuitem" class="wf-menu__item" onClick={() => props.onClick()}>
    <span class={`wf-menu__tile wf-menu__tile--${props.tile}`}>{props.icon}</span>
    <span class="wf-menu__text">
      <span class="wf-menu__title">{props.title}</span>
      <span class="wf-menu__hint">{props.hint}</span>
    </span>
  </button>
);

/** Closes the menu on a click outside it or on Escape, and focuses its first choice. */
function dismissable(menu: () => HTMLElement | undefined, onClose: () => void): void {
  const onPointerDown = (event: PointerEvent) => {
    const element = menu();
    if (element && !element.contains(event.target as Node)) onClose();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose();
  };
  onMount(() => {
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    menu()?.querySelector('button')?.focus();
  });
  onCleanup(() => {
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('keydown', onKeyDown);
  });
}

/** The choices offered on a branch: a new step, or an existing model to join. */
const WorkflowAddMenu: Component<Props> = (props) => {
  let ref: HTMLDivElement | undefined;
  const choices = () => CHOICES.filter((c) => props.allowModel || c.type !== 'inference');
  const existing = () => (props.allowModel ? props.connectable : []);
  dismissable(
    () => ref,
    () => props.onClose(),
  );

  return (
    <div
      ref={ref}
      class="wf-menu"
      role="menu"
      aria-label="Add a step"
      style={{ left: `${props.x}px`, top: `${props.y}px` }}
    >
      <div class="wf-menu__heading">Add a step</div>
      <For each={choices()}>
        {(choice) => (
          <MenuItem
            tile={choice.type}
            icon={choice.icon()}
            title={choice.title}
            hint={choice.hint}
            onClick={() => props.onPick(choice.type)}
          />
        )}
      </For>
      <Show when={existing().length > 0}>
        <div class="wf-menu__heading wf-menu__heading--divided">Or send to an existing model</div>
        <For each={existing()}>
          {(node) => (
            <MenuItem
              tile="link"
              icon={<IconLink size={15} />}
              title={node.label || 'Model'}
              hint={routeModelLabel(node.type === 'inference' ? node.route : null, props.models)}
              onClick={() => props.onConnect(node.id)}
            />
          )}
        </For>
      </Show>
    </div>
  );
};

export default WorkflowAddMenu;
