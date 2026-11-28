import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import type { WorkflowNode, WorkflowTraceStep } from 'manifest-shared';
import WorkflowNodeCard from '../../../src/components/workflow/WorkflowNodeCard';
import type { LayoutItem } from '../../../src/services/workflow-layout';
import { availableModel, nodeOf, privacy, traceStep } from './fixtures';

const ITEM: LayoutItem = { id: 'x', kind: 'node', x: 10, y: 20, width: 224, height: 78 };

interface Options {
  selected?: boolean;
  issues?: number;
  traced?: boolean;
  step?: WorkflowTraceStep;
}

function renderCard(node: WorkflowNode, options: Options = {}) {
  const onSelect = vi.fn();
  const utils = render(() => (
    <WorkflowNodeCard
      node={node}
      item={ITEM}
      selected={options.selected ?? false}
      issues={options.issues ?? 0}
      traced={options.traced ?? false}
      step={options.step}
      customProviders={[]}
      onSelect={onSelect}
    />
  ));
  return { ...utils, onSelect, card: utils.container.querySelector('button')! };
}

const definition = privacy();

describe('WorkflowNodeCard', () => {
  it('names the step by kind and label, and places it at its layout box', () => {
    const { card } = renderCard(nodeOf(definition, 'already-private'));
    expect(card.getAttribute('aria-label')).toBe('If: Already private?');
    expect(card.getAttribute('data-node-id')).toBe('already-private');
    expect(card.style.left).toBe('10px');
    expect(card.style.top).toBe('20px');
    expect(card.style.width).toBe('224px');
    // Icon and title only: the condition lives in the side drawer.
    expect(card.textContent).toBe('Already private?');
  });

  it('falls back to the kind name when the step has no label', () => {
    renderCard({ ...nodeOf(definition, 'request'), label: '' });
    expect(screen.getByRole('button', { name: 'Request: Request' })).toBeDefined();
    expect(screen.queryByText('Every request')).toBeNull();
  });

  it('selects the step on click without the click reaching the canvas', () => {
    const outer = vi.fn();
    const onSelect = vi.fn();
    render(() => (
      <div onClick={outer}>
        <WorkflowNodeCard
          node={nodeOf(definition, 'standard')}
          item={ITEM}
          selected={false}
          issues={0}
          traced={false}
          customProviders={[]}
          onSelect={onSelect}
        />
      </div>
    ));
    fireEvent.click(screen.getByRole('button'));
    expect(onSelect).toHaveBeenCalledWith('standard');
    expect(outer).not.toHaveBeenCalled();
  });

  it('draws the model that answers private requests in the private color', () => {
    const { card } = renderCard(nodeOf(definition, 'private'));
    expect(card.textContent).toBe('Private model');
    expect(card.classList.contains('wf-node--private')).toBe(true);
    const standard = renderCard(nodeOf(definition, 'standard')).card;
    expect(standard.classList.contains('wf-node--private')).toBe(false);
  });

  it('flags a step that has no model yet with the warning badge only', () => {
    const { container } = renderCard(nodeOf(privacy(null), 'standard'), { issues: 1 });
    expect(container.querySelector('.wf-node__sub')).toBeNull();
    expect(container.querySelector('.wf-node__badge--issue')).not.toBeNull();
  });

  it('draws an input handle, and one output per branch', () => {
    const condition = renderCard(nodeOf(definition, 'already-private')).container;
    expect(condition.querySelectorAll('.wf-node__handle--in')).toHaveLength(1);
    expect(condition.querySelectorAll('.wf-node__handle--out')).toHaveLength(2);
  });

  it('gives the request step no input and a model step one output to the response', () => {
    const start = renderCard(nodeOf(definition, 'request')).container;
    expect(start.querySelectorAll('.wf-node__handle--in')).toHaveLength(0);
    expect(start.querySelectorAll('.wf-node__handle--out')).toHaveLength(1);
    const model = renderCard(nodeOf(definition, 'standard')).container;
    expect(model.querySelectorAll('.wf-node__handle--out')).toHaveLength(1);
  });

  it('marks the selected step as pressed', () => {
    const { card } = renderCard(nodeOf(definition, 'standard'), { selected: true });
    expect(card.getAttribute('aria-pressed')).toBe('true');
    expect(card.classList.contains('wf-node--selected')).toBe(true);
  });

  it('shows a warning badge when the step needs attention', () => {
    const { container } = renderCard(nodeOf(definition, 'standard'), { issues: 2 });
    expect(container.querySelector('[title="Needs attention"]')).not.toBeNull();
  });

  it('replaces the warning with a check once a run went through the step', () => {
    const { container } = renderCard(nodeOf(definition, 'standard'), { issues: 1, traced: true });
    expect(container.querySelector('[title="Needs attention"]')).toBeNull();
    const badge = container.querySelector('.wf-node__badge--ok')!;
    expect(badge.classList.contains('wf-node__badge--warn')).toBe(false);
  });

  it('shows the score an AI check gave during the run', () => {
    const step = traceStep({ detail: { score: 0.8 } });
    const { container } = renderCard(nodeOf(definition, 'privacy-check'), { traced: true, step });
    expect(container.querySelector('.wf-node__outcome')?.textContent).toBe('0.80 → yes');
  });

  it('warns when the AI check failed during the run', () => {
    const step = traceStep({ output: 'no', detail: { failed: 'timeout' } });
    const { container } = renderCard(nodeOf(definition, 'privacy-check'), { traced: true, step });
    expect(container.querySelector('.wf-node__badge--warn')).not.toBeNull();
    const outcome = container.querySelector('.wf-node__outcome')!;
    expect(outcome.textContent).toBe('timeout → no');
    expect(outcome.classList.contains('wf-node__outcome--warn')).toBe(true);
  });
});
