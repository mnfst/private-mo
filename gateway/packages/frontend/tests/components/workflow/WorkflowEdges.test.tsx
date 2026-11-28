import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createConditionNode, createDefaultWorkflow } from 'manifest-shared';
import WorkflowEdges from '../../../src/components/workflow/WorkflowEdges';
import { edgeId, layoutWorkflow } from '../../../src/services/workflow-layout';
import { privacy } from './fixtures';

function renderEdges(definition = privacy(), traced = new Set<string>()) {
  const layout = layoutWorkflow(definition);
  const onInsert = vi.fn();
  const outer = vi.fn();
  const utils = render(() => (
    <div onClick={outer}>
      <WorkflowEdges layout={layout} traced={traced} onInsert={onInsert} />
    </div>
  ));
  return { ...utils, layout, onInsert, outer };
}

describe('WorkflowEdges', () => {
  it('draws one connector per edge, sized like the flow', () => {
    const { container, layout } = renderEdges();
    const svg = container.querySelector('svg.wf-edges')!;
    expect(svg.getAttribute('width')).toBe(String(layout.width));
    expect(container.querySelectorAll('path.wf-edge')).toHaveLength(layout.edges.length);
  });

  it('labels branches and marks the positive ones', () => {
    const { container } = renderEdges();
    const labels = [...container.querySelectorAll('.wf-edge-label')];
    const text = labels.map((l) => l.textContent);
    expect(text).toEqual(expect.arrayContaining(['true', 'false', 'yes', 'no']));
    const yes = labels.find((l) => l.textContent === 'yes')!;
    const no = labels.find((l) => l.textContent === 'no')!;
    expect(yes.classList.contains('wf-edge-label--positive')).toBe(true);
    expect(no.classList.contains('wf-edge-label--positive')).toBe(false);
  });

  it('lights up the connectors and labels a run went through', () => {
    const traced = new Set([edgeId('privacy-check', 'yes')]);
    const { container } = renderEdges(privacy(), traced);
    const lit = container.querySelectorAll('path.wf-edge--traced');
    expect(lit).toHaveLength(1);
    expect(lit[0].getAttribute('marker-end')).toBe('url(#wf-arrow-traced)');
    expect(container.querySelector('.wf-edge-label--traced')?.textContent).toBe('yes');
    const others = container.querySelectorAll('path.wf-edge--branch:not(.wf-edge--traced)');
    expect(others[0].getAttribute('marker-end')).toBe('url(#wf-arrow)');
  });

  it('draws an open branch without an arrow head', () => {
    const base = createDefaultWorkflow(null);
    const definition = {
      ...base,
      nodes: [
        { ...base.nodes[0], outputs: { next: 'c' } },
        { ...createConditionNode('c'), outputs: { true: null, false: 'standard' } },
        base.nodes[1],
      ],
    };
    const { container } = renderEdges(definition);
    const open = container.querySelector('path.wf-edge--open')!;
    expect(open.hasAttribute('marker-end')).toBe(false);
  });

  it('offers to insert a step on a branch', () => {
    const { layout, onInsert, outer } = renderEdges(createDefaultWorkflow(null));
    const buttons = screen.getAllByRole('button', { name: 'Add a step here' });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    const edge = layout.edges.find((e) => e.kind === 'branch')!;
    expect(onInsert).toHaveBeenCalledWith({ nodeId: 'request', port: 'next' }, edge);
    expect(outer).not.toHaveBeenCalled();
  });
});
