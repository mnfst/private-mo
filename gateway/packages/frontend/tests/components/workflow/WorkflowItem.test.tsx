import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createDefaultWorkflow, workflowIssues } from 'manifest-shared';
import WorkflowItem from '../../../src/components/workflow/WorkflowItem';
import {
  END_ID,
  type LayoutItem,
  type WorkflowHighlight,
} from '../../../src/services/workflow-layout';
import { privacy, traceStep } from './fixtures';

const empty: WorkflowHighlight = { nodes: new Set(), edges: new Set() };

function renderItem(item: LayoutItem, highlight = empty, definition = privacy()) {
  const onSelect = vi.fn();
  const onOpenAdd = vi.fn();
  const outer = vi.fn();
  const utils = render(() => (
    <div onClick={outer}>
      <WorkflowItem
        item={item}
        definition={definition}
        selectedId="privacy-check"
        issues={workflowIssues(definition)}
        highlight={highlight}
        steps={[traceStep({ detail: { score: 0.7 } })]}
        models={[]}
        customProviders={[]}
        onSelect={onSelect}
        onOpenAdd={onOpenAdd}
      />
    </div>
  ));
  return { ...utils, onSelect, onOpenAdd, outer };
}

const box = { x: 1, y: 2, width: 100, height: 40 };

describe('WorkflowItem', () => {
  it('renders a step card with its selection, trace and run outcome', () => {
    const highlight = { nodes: new Set(['privacy-check']), edges: new Set<string>() };
    renderItem({ ...box, id: 'privacy-check', kind: 'node' }, highlight);
    const card = screen.getByRole('button', { name: 'AI check: Private matter?' });
    expect(card.getAttribute('aria-pressed')).toBe('true');
    expect(card.classList.contains('wf-node--traced')).toBe(true);
    expect(card.textContent).toContain('0.70 → yes');
  });

  it('counts only the issues of its own step', () => {
    const definition = createDefaultWorkflow(null);
    const { container } = renderItem({ ...box, id: 'request', kind: 'node' }, empty, definition);
    expect(container.querySelector('[title="Needs attention"]')).toBeNull();
    const model = renderItem({ ...box, id: 'standard', kind: 'node' }, empty, definition);
    expect(model.container.querySelector('[title="Needs attention"]')).not.toBeNull();
  });

  it('renders nothing for a step that is no longer in the workflow', () => {
    const { container } = renderItem({ ...box, id: 'gone', kind: 'node' });
    expect(container.querySelector('button')).toBeNull();
  });

  it('opens the add menu for an open branch', () => {
    const item: LayoutItem = {
      ...box,
      id: 'add',
      kind: 'add',
      parent: { nodeId: 'x', port: 'true' },
    };
    const { onOpenAdd, outer } = renderItem(item);
    const button = screen.getByRole('button', { name: 'Add step' });
    expect(button.style.left).toBe('1px');
    expect(button.style.height).toBe('40px');
    fireEvent.click(button);
    expect(onOpenAdd).toHaveBeenCalledWith({ nodeId: 'x', port: 'true' }, item);
    expect(outer).not.toHaveBeenCalled();
  });

  it('renders the response, lit up once a run reached a model', () => {
    const item: LayoutItem = { ...box, id: END_ID, kind: 'end' };
    const plain = renderItem(item).container.querySelector('.wf-end')!;
    expect(plain.textContent).toContain('Response');
    expect(plain.classList.contains('wf-end--traced')).toBe(false);
    const lit = renderItem(item, { nodes: new Set([END_ID]), edges: new Set() });
    expect(lit.container.querySelector('.wf-end--traced')).not.toBeNull();
  });
});
