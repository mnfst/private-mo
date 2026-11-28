import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import WorkflowAddMenu from '../../../src/components/workflow/WorkflowAddMenu';
import { connectableNodes } from '../../../src/services/workflow-graph';
import { availableModel, nodeOf, privacy } from './fixtures';

function renderMenu(allowModel: boolean, definition = privacy()) {
  const onPick = vi.fn();
  const onConnect = vi.fn();
  const onClose = vi.fn();
  const utils = render(() => (
    <WorkflowAddMenu
      x={40}
      y={60}
      allowModel={allowModel}
      connectable={connectableNodes(definition)}
      models={[availableModel()]}
      onPick={onPick}
      onConnect={onConnect}
      onClose={onClose}
    />
  ));
  return { ...utils, onPick, onConnect, onClose };
}

const titles = () =>
  screen.getAllByRole('menuitem').map((b) => b.querySelector('.wf-menu__title')?.textContent);

describe('WorkflowAddMenu', () => {
  it('is placed at the given point and focuses its first choice', () => {
    renderMenu(true);
    const menu = screen.getByRole('menu', { name: 'Add a step' });
    expect(menu.style.left).toBe('40px');
    expect(menu.style.top).toBe('60px');
    expect(document.activeElement).toBe(screen.getAllByRole('menuitem')[0]);
  });

  it('offers every step and the existing models on an open branch', () => {
    renderMenu(true);
    expect(titles()).toEqual(['If', 'AI check', 'Model', 'Private model', 'Standard model']);
    expect(screen.getByText('Or send to an existing model')).toBeDefined();
    expect(screen.getAllByText('GPT-5')).toHaveLength(2);
  });

  it('offers no model when inserting on a branch that already leads somewhere', () => {
    renderMenu(false);
    expect(titles()).toEqual(['If', 'AI check']);
    expect(screen.queryByText('Or send to an existing model')).toBeNull();
  });

  it('names an unnamed model step "Model"', () => {
    const definition = privacy();
    nodeOf(definition, 'standard').label = '';
    renderMenu(true, definition);
    expect(titles().slice(3)).toEqual(['Private model', 'Model']);
  });

  it('reports the picked kind of step', () => {
    const { onPick } = renderMenu(true);
    fireEvent.click(screen.getByText('AI check'));
    expect(onPick).toHaveBeenCalledWith('classifier');
  });

  it('reports the existing model to connect to', () => {
    const { onConnect } = renderMenu(true);
    fireEvent.click(screen.getByText('Standard model'));
    expect(onConnect).toHaveBeenCalledWith('standard');
  });

  it('closes on Escape but not on other keys', () => {
    const { onClose } = renderMenu(true);
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on a press outside, not on a press inside', () => {
    const { onClose } = renderMenu(true);
    fireEvent.pointerDown(screen.getByText('If'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stops listening once closed', () => {
    const { onClose, unmount } = renderMenu(true);
    unmount();
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.pointerDown(document.body);
    expect(onClose).not.toHaveBeenCalled();
  });
});
