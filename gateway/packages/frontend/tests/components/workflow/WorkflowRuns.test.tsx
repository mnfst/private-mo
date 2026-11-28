import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import type { WorkflowRunRecord } from 'manifest-shared';
import WorkflowRuns from '../../../src/components/workflow/WorkflowRuns';
import { availableModel, runResult, traceStep } from './fixtures';

function at(hours: number, minutes: number, seconds: number): string {
  const today = new Date();
  today.setHours(hours, minutes, seconds, 0);
  return today.toISOString();
}

const ROUTED: WorkflowRunRecord = {
  id: 'r1',
  created_at: at(9, 5, 7),
  request_id: 'req-1',
  result: runResult({
    durationMs: 1500,
    steps: [
      traceStep({ nodeId: 'request', type: 'start', label: 'Request', output: 'next' }),
      traceStep({ nodeId: 'c', type: 'condition', label: '', output: 'false' }),
      traceStep({ detail: { score: 0.91 } }),
      traceStep({ nodeId: 'k2', label: 'Rude?', output: 'no', detail: { failed: 'timeout' } }),
      traceStep({ nodeId: 'k3', label: 'Odd?', output: null }),
      traceStep({ nodeId: 'standard', type: 'inference', label: 'Standard', output: null }),
    ],
  }),
};

const FAILED: WorkflowRunRecord = {
  id: 'r2',
  created_at: at(10, 0, 0),
  request_id: null,
  result: runResult({ error: 'No model step reached', route: null, durationMs: 8 }),
};

function renderRuns(runs: WorkflowRunRecord[], selectedId: string | null = null) {
  const onSelect = vi.fn();
  const onRefresh = vi.fn();
  const utils = render(() => (
    <WorkflowRuns
      runs={runs}
      models={[availableModel()]}
      selectedId={selectedId}
      onSelect={onSelect}
      onRefresh={onRefresh}
    />
  ));
  return { ...utils, onSelect, onRefresh };
}

const runButtons = (container: HTMLElement) => [...container.querySelectorAll('button.wf-run')];

describe('WorkflowRuns', () => {
  it('says when no request went through the workflow yet', () => {
    renderRuns([]);
    expect(screen.getByText(/No request has gone through this workflow yet/)).toBeDefined();
  });

  it('refreshes the list', () => {
    const { onRefresh } = renderRuns([]);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('shows when each request ran, its decisions, its model and how long it took', () => {
    const { container } = renderRuns([ROUTED]);
    const [run] = runButtons(container);
    expect(run.querySelector('.wf-run__time')?.textContent).toBe('09:05:07');
    const steps = [...run.querySelectorAll('.wf-run__step')].map((s) => s.textContent);
    expect(steps).toEqual([
      'condition: false',
      'Private matter?: 0.91 → yes',
      'Rude?: timeout → no',
      'Odd?: ',
    ]);
    expect(run.querySelectorAll('.wf-run__step--warn')).toHaveLength(1);
    expect(run.querySelector('.wf-run__model')?.textContent).toBe('GPT-5');
    expect(run.querySelector('.wf-run__duration')?.textContent).toBe('1.5 s');
  });

  it('shows the error of a request that reached no model', () => {
    const { container } = renderRuns([FAILED]);
    expect(container.querySelector('.wf-run__model')?.textContent).toBe('No model step reached');
  });

  it('selects a request, and unselects it on a second click', () => {
    const { container, onSelect } = renderRuns([ROUTED, FAILED], 'r1');
    const [first, second] = runButtons(container);
    expect(first.getAttribute('aria-pressed')).toBe('true');
    expect(first.classList.contains('wf-run--selected')).toBe(true);
    expect(second.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(second);
    expect(onSelect).toHaveBeenLastCalledWith(FAILED);
    fireEvent.click(first);
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });
});
