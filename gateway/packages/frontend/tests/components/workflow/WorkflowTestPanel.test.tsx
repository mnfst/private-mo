import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import {
  createConditionNode,
  createDefaultWorkflow,
  type WorkflowDefinition,
  type WorkflowRunResult,
} from 'manifest-shared';
import WorkflowTestPanel, {
  testableMarks,
} from '../../../src/components/workflow/WorkflowTestPanel';
import { availableModel, privacy, runResult } from './fixtures';

function withConditions(
  ...patches: Partial<ReturnType<typeof createConditionNode>>[]
): WorkflowDefinition {
  const base = createDefaultWorkflow(null);
  const conditions = patches.map((patch, i) => ({ ...createConditionNode(`c${i}`), ...patch }));
  return { ...base, nodes: [...base.nodes, ...conditions] };
}

interface Options {
  definition?: WorkflowDefinition;
  result?: WorkflowRunResult | null;
  running?: boolean;
}

function renderPanel(options: Options = {}) {
  const onRun = vi.fn();
  const onClose = vi.fn();
  const utils = render(() => (
    <WorkflowTestPanel
      definition={options.definition ?? privacy()}
      models={[availableModel()]}
      result={options.result ?? null}
      running={options.running ?? false}
      onRun={onRun}
      onClose={onClose}
    />
  ));
  const input = screen.getByLabelText('Message to test') as HTMLTextAreaElement;
  const runButton = utils.container.querySelector('.wf-test__run') as HTMLButtonElement;
  return { ...utils, onRun, onClose, input, runButton };
}

describe('testableMarks', () => {
  it('offers the metadata the If steps compare, once each', () => {
    const definition = withConditions(
      { key: 'private', value: 'true' },
      { key: 'private', value: 'true' },
      { key: 'tier', operator: 'exists' },
    );
    expect(testableMarks(definition)).toEqual([
      { key: 'private', value: 'true' },
      { key: 'tier', value: 'true' },
    ]);
  });

  it('skips header checks and checks that are not set up', () => {
    const definition = withConditions(
      { source: 'header', key: 'x-plan', value: 'pro' },
      { key: '', value: 'x' },
      { key: 'lang', value: '' },
    );
    expect(testableMarks(definition)).toEqual([]);
  });
});

describe('WorkflowTestPanel', () => {
  it('cannot run without a message', () => {
    const { runButton, input, onRun } = renderPanel();
    expect(runButton.disabled).toBe(true);
    fireEvent.input(input, { target: { value: '   ' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(runButton.disabled).toBe(true);
    expect(onRun).not.toHaveBeenCalled();
  });

  it('runs the trimmed message with the Run button', () => {
    const { runButton, input, onRun } = renderPanel();
    fireEvent.input(input, { target: { value: '  my health  ' } });
    expect(runButton.disabled).toBe(false);
    fireEvent.click(runButton);
    expect(onRun).toHaveBeenCalledWith('my health', {});
  });

  it('runs on Enter but lets Shift+Enter add a line', () => {
    const { input, onRun } = renderPanel();
    fireEvent.input(input, { target: { value: 'hello' } });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    fireEvent.keyDown(input, { key: 'a' });
    expect(onRun).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onRun).toHaveBeenCalledWith('hello', {});
  });

  it('does not run again while a run is in progress', () => {
    const { input, runButton, onRun } = renderPanel({ running: true });
    fireEvent.input(input, { target: { value: 'hello' } });
    expect(runButton.disabled).toBe(true);
    expect(runButton.textContent).toBe('Running…');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onRun).not.toHaveBeenCalled();
  });

  it('sends the marks switched on with the message', () => {
    const { input, onRun } = renderPanel();
    const mark = screen.getByRole('switch', { name: 'Send private=true' });
    expect(mark.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(mark);
    expect(mark.getAttribute('aria-checked')).toBe('true');
    fireEvent.input(input, { target: { value: 'hi' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onRun).toHaveBeenLastCalledWith('hi', { private: 'true' });
    fireEvent.click(mark);
    expect(mark.getAttribute('aria-checked')).toBe('false');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onRun).toHaveBeenLastCalledWith('hi', {});
  });

  it('shows where the run ended and how long it took', () => {
    const steps = [
      {
        nodeId: 'standard',
        type: 'inference' as const,
        label: 'Standard model',
        output: null,
        durationMs: 1,
        detail: {},
      },
    ];
    const { container } = renderPanel({ result: runResult({ steps, durationMs: 42 }) });
    const result = container.querySelector('.wf-test__result')!;
    expect(result.textContent).toContain('Standard model · GPT-5');
    expect(result.textContent).toContain('42 ms');
    expect(result.classList.contains('wf-test__result--error')).toBe(false);
  });

  it('shows a failed run as an error', () => {
    const { container } = renderPanel({ result: runResult({ error: 'Nothing matched' }) });
    const result = container.querySelector('.wf-test__result')!;
    expect(result.textContent).toContain('Nothing matched');
    expect(result.classList.contains('wf-test__result--error')).toBe(true);
  });

  it('closes', () => {
    const { onClose } = renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Close test' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
