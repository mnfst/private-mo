import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { createDefaultWorkflow, workflowIssues, type WorkflowDefinition } from 'manifest-shared';
import WorkflowCanvas from '../../../src/components/workflow/WorkflowCanvas';
import { insertNode } from '../../../src/services/workflow-graph';
import { layoutWorkflow } from '../../../src/services/workflow-layout';
import { availableModel, privacy, ROUTE } from './fixtures';

const EMPTY_HIGHLIGHT = { nodes: new Set<string>(), edges: new Set<string>() };

/** The default workflow with an If after the request: its "true" branch is open. */
function openBranch(): { definition: WorkflowDefinition; ifId: string } {
  const result = insertNode(
    createDefaultWorkflow(ROUTE),
    { nodeId: 'request', port: 'next' },
    'condition',
  );
  return { definition: result.definition, ifId: result.nodeId };
}

function renderCanvas(initial: WorkflowDefinition = privacy()) {
  const [definition, setDefinition] = createSignal(initial);
  const [selectedId, setSelectedId] = createSignal<string | null>(null);
  const [insetRight, setInsetRight] = createSignal(0);
  const onSelect = vi.fn();
  const onAdd = vi.fn();
  const onConnect = vi.fn();
  const utils = render(() => (
    <WorkflowCanvas
      definition={definition()}
      layout={layoutWorkflow(definition())}
      selectedId={selectedId()}
      issues={workflowIssues(definition())}
      highlight={EMPTY_HIGHLIGHT}
      steps={[]}
      models={[availableModel()]}
      customProviders={[]}
      insetRight={insetRight()}
      insetBottom={0}
      onSelect={onSelect}
      onAdd={onAdd}
      onConnect={onConnect}
    >
      <p>floating child</p>
    </WorkflowCanvas>
  ));
  const stage = utils.container.querySelector('.wf-stage') as HTMLElement;
  const canvas = utils.container.querySelector('.wf-canvas') as HTMLElement;
  return {
    ...utils,
    stage,
    canvas,
    setDefinition,
    setSelectedId,
    setInsetRight,
    onSelect,
    onAdd,
    onConnect,
  };
}

function translateX(stage: HTMLElement): number {
  return Number(/translate\((-?[\d.]+)px/.exec(stage.style.transform)![1]);
}

describe('WorkflowCanvas', () => {
  beforeEach(() => {
    // jsdom has no layout: give the canvas element a size.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.classList.contains('wf-canvas') ? 1000 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.classList.contains('wf-canvas') ? 600 : 0;
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders every step, the response and its children, fitted to the canvas', () => {
    const { stage } = renderCanvas();
    const layout = layoutWorkflow(privacy());
    expect(stage.style.width).toBe(`${layout.width}px`);
    expect(screen.getByRole('button', { name: 'If: Already private?' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Model: Standard model' })).toBeDefined();
    expect(screen.getByText('Response')).toBeDefined();
    expect(screen.getByText('floating child')).toBeDefined();
    const zoom = Number(/scale\(([\d.]+)\)/.exec(stage.style.transform)![1]);
    expect(zoom).toBeCloseTo((1000 - 64) / layout.width);
  });

  it('zooms in and out, and fits back to the view', () => {
    const { stage } = renderCanvas();
    const fitted = stage.style.transform;
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(stage.style.transform).not.toBe(fitted);
    fireEvent.click(screen.getByRole('button', { name: 'Fit to view' }));
    expect(stage.style.transform).toBe(fitted);
    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(stage.style.transform).not.toBe(fitted);
  });

  it('selects a step, and deselects on a click on the empty canvas', () => {
    const { canvas, onSelect } = renderCanvas();
    fireEvent.click(screen.getByRole('button', { name: 'Model: Standard model' }));
    expect(onSelect).toHaveBeenLastCalledWith('standard');
    fireEvent.pointerDown(canvas, { button: 0 });
    expect(canvas.classList.contains('wf-canvas--dragging')).toBe(true);
    fireEvent.pointerUp(canvas);
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it('adds a step of the picked kind on an open branch', () => {
    const { definition, ifId } = openBranch();
    const { onAdd } = renderCanvas(definition);
    fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
    const menu = screen.getByRole('menu', { name: 'Add a step' });
    const left = parseFloat(menu.style.left);
    expect(left).toBeGreaterThanOrEqual(8);
    expect(left).toBeLessThanOrEqual(1000 - 288 - 8);
    fireEvent.click(screen.getByText('Answer with this model'));
    expect(onAdd).toHaveBeenCalledWith({ nodeId: ifId, port: 'true' }, 'inference');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('sends an open branch to an existing model', () => {
    const { definition, ifId } = openBranch();
    const { onConnect } = renderCanvas(definition);
    fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
    fireEvent.click(screen.getByText('Standard model', { selector: '.wf-menu__title' }));
    expect(onConnect).toHaveBeenCalledWith({ nodeId: ifId, port: 'true' }, 'standard');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('inserts a step on a branch, without offering a model there', () => {
    const { onAdd } = renderCanvas(createDefaultWorkflow(ROUTE));
    fireEvent.click(screen.getByRole('button', { name: 'Add a step here' }));
    expect(screen.queryByText('Answer with this model')).toBeNull();
    fireEvent.click(screen.getByText('Branch on metadata or a header'));
    expect(onAdd).toHaveBeenCalledWith({ nodeId: 'request', port: 'next' }, 'condition');
  });

  it('closes the add menu on Escape', () => {
    renderCanvas(createDefaultWorkflow(ROUTE));
    fireEvent.click(screen.getByRole('button', { name: 'Add a step here' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('brings the selected step out from under the side panel', () => {
    const { stage, setSelectedId, setInsetRight } = renderCanvas();
    const before = translateX(stage);
    setSelectedId('standard');
    setInsetRight(372);
    expect(translateX(stage)).toBeLessThan(before);
  });

  it('does not move for a selection that is not on the canvas', () => {
    const { stage, setSelectedId } = renderCanvas();
    const before = stage.style.transform;
    setSelectedId('missing');
    expect(stage.style.transform).toBe(before);
  });

  it('fits again when the shape of the flow changes', () => {
    const { stage, setDefinition, setSelectedId } = renderCanvas();
    setSelectedId('standard');
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    setDefinition(createDefaultWorkflow(ROUTE));
    expect(stage.style.width).toBe(`${layoutWorkflow(createDefaultWorkflow(ROUTE)).width}px`);
    expect(stage.style.transform).toContain('scale(1)');
  });

  it('fits again when the canvas is resized, and stops watching once removed', () => {
    const observers: {
      callback: () => void;
      observe: ReturnType<typeof vi.fn>;
      disconnect: ReturnType<typeof vi.fn>;
    }[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        disconnect = vi.fn();
        constructor(public callback: () => void) {
          observers.push(this);
        }
      },
    );
    const { stage, canvas, unmount } = renderCanvas();
    expect(observers[0].observe).toHaveBeenCalledWith(canvas);
    const fitted = stage.style.transform;
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    observers[0].callback();
    expect(stage.style.transform).toBe(fitted);
    unmount();
    expect(observers[0].disconnect).toHaveBeenCalledTimes(1);
  });
});
