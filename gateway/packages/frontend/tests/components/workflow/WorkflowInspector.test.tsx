import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { WORKFLOW_DEFAULT_QUESTIONS, workflowIssues, type WorkflowNode } from 'manifest-shared';
import WorkflowInspector from '../../../src/components/workflow/WorkflowInspector';
import { availableModel, nodeOf, privacy } from './fixtures';

function renderInspector(
  node: WorkflowNode,
  issues = workflowIssues(privacy()).filter((i) => i.nodeId === node.id),
) {
  const handlers = {
    onChange: vi.fn(),
    onPickModel: vi.fn(),
    onSwap: vi.fn(),
    onDelete: vi.fn(),
    onClose: vi.fn(),
  };
  const utils = render(() => (
    <WorkflowInspector
      node={node}
      issues={issues}
      models={[availableModel()]}
      customProviders={[]}
      {...handlers}
    />
  ));
  return { ...utils, ...handlers };
}

const definition = privacy();

describe('WorkflowInspector', () => {
  it('explains the request step and offers nothing to edit or delete', () => {
    renderInspector(nodeOf(definition, 'request'));
    expect(screen.getByRole('dialog', { name: 'Request settings' })).toBeDefined();
    // The drawer header is the icon and the name only.
    expect(screen.queryByText('Every request sent to this harness starts here.')).toBeNull();
    expect(screen.getByText(/Requests enter here/)).toBeDefined();
    expect(screen.queryByLabelText('Name')).toBeNull();
    expect(screen.queryByText('Delete step')).toBeNull();
  });

  it('edits an If step: name, condition form and branch swap', () => {
    const { onChange, onSwap } = renderInspector(nodeOf(definition, 'already-private'));
    expect(screen.getByRole('dialog', { name: 'If settings' })).toBeDefined();
    const name = screen.getByLabelText('Name') as HTMLInputElement;
    expect(name.value).toBe('Already private?');
    fireEvent.input(name, { target: { value: 'Marked?' } });
    expect(onChange).toHaveBeenCalledWith({ label: 'Marked?' });
    expect(screen.getByLabelText('Metadata key')).toBeDefined();
    fireEvent.click(screen.getByText('Swap true and false'));
    expect(onSwap).toHaveBeenCalledTimes(1);
  });

  it('edits an AI check and opens the model picker for it', () => {
    const { onChange, onPickModel } = renderInspector(nodeOf(definition, 'privacy-check'));
    expect(screen.getByRole('dialog', { name: 'AI check settings' })).toBeDefined();
    expect(screen.getByText('Swap yes and no')).toBeDefined();
    fireEvent.input(screen.getByLabelText('Question 1'), { target: { value: 'Q?' } });
    expect(onChange).toHaveBeenCalledWith({
      questions: ['Q?', ...WORKFLOW_DEFAULT_QUESTIONS.slice(1)],
    });
    fireEvent.click(screen.getByRole('button', { name: /GPT-5/ }));
    expect(onPickModel).toHaveBeenCalledTimes(1);
  });

  it('edits a model step, which has no branches to swap', () => {
    const { onPickModel, onChange } = renderInspector(nodeOf(definition, 'private'));
    expect(screen.getByRole('dialog', { name: 'Model settings' })).toBeDefined();
    fireEvent.click(screen.getByRole('switch', { name: 'Mark the response' }));
    expect(onChange).toHaveBeenCalledWith({ metadata: {} });
    expect(screen.queryByText(/^Swap/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /GPT-5/ }));
    expect(onPickModel).toHaveBeenCalledTimes(1);
  });

  it('lists what is left to fix on the step, without the step name', () => {
    const node = nodeOf(privacy(null), 'privacy-check');
    renderInspector(
      node,
      workflowIssues(privacy(null)).filter((i) => i.nodeId === node.id),
    );
    expect(screen.getByText('Choose the model that answers')).toBeDefined();
  });

  it('shows no issue list for a finished step', () => {
    const { container } = renderInspector(nodeOf(definition, 'standard'));
    expect(container.querySelector('.wf-inspector__issues')).toBeNull();
  });

  it('deletes the step and closes the panel', () => {
    const { onDelete, onClose } = renderInspector(nodeOf(definition, 'standard'));
    fireEvent.click(screen.getByText('Delete step'));
    expect(onDelete).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('opens as a drawer that closes on Escape and on the backdrop', () => {
    const { onClose } = renderInspector(nodeOf(definition, 'request'));
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(document.querySelector('.wf-drawer-backdrop')!);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
