import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { workflowIssues, type WorkflowIssue } from 'manifest-shared';
import WorkflowToolbar from '../../../src/components/workflow/WorkflowToolbar';
import { privacy } from './fixtures';

interface Options {
  enabled?: boolean;
  dirty?: boolean;
  saved?: boolean;
  saving?: boolean;
  issues?: WorkflowIssue[];
}

function renderToolbar(options: Options = {}) {
  const handlers = { onSave: vi.fn(), onDiscard: vi.fn(), onIssue: vi.fn() };
  const utils = render(() => (
    <WorkflowToolbar
      enabled={options.enabled ?? false}
      dirty={options.dirty ?? false}
      saved={options.saved ?? true}
      saving={options.saving ?? false}
      issues={options.issues ?? []}
      {...handlers}
    />
  ));
  const save = screen.getByRole('button', { name: /^Sav/ }) as HTMLButtonElement;
  return { ...utils, ...handlers, save };
}

const issues: WorkflowIssue[] = [
  ...workflowIssues(privacy(null)),
  { nodeId: 'x', port: null, code: 'missing_value', message: 'If: set a value' },
  { nodeId: 'y', port: null, code: 'missing_value', message: 'If 2: set a value' },
];

describe('WorkflowToolbar', () => {
  it('shows a running workflow with nothing to save', () => {
    const { save } = renderToolbar({ enabled: true });
    expect(screen.getByText('Running')).toBeDefined();
    expect(save.disabled).toBe(true);
    expect(screen.queryByText('Unsaved changes')).toBeNull();
  });

  it('shows a workflow that is not running', () => {
    renderToolbar();
    expect(screen.getByText('Not running')).toBeDefined();
  });

  it('has no switch, template or app instructions', () => {
    renderToolbar();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByText('Privacy template')).toBeNull();
    expect(screen.queryByText('Connect your app')).toBeNull();
  });

  it('saves and discards unsaved changes', () => {
    const { save, onSave, onDiscard } = renderToolbar({ dirty: true });
    expect(screen.getByText('Unsaved changes')).toBeDefined();
    fireEvent.click(save);
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(onSave).toHaveBeenCalled();
    expect(onDiscard).toHaveBeenCalled();
  });

  it('offers no discard for a workflow that was never saved', () => {
    renderToolbar({ dirty: true, saved: false });
    expect(screen.queryByRole('button', { name: 'Discard' })).toBeNull();
  });

  it('locks saving while saving', () => {
    const { save } = renderToolbar({ dirty: true, saving: true });
    expect(save.textContent).toBe('Saving…');
    expect(save.disabled).toBe(true);
  });

  it('lists the first three issues, counts the rest and jumps to a step', () => {
    const { onIssue } = renderToolbar({ issues });
    expect(screen.getByText('To finish:')).toBeDefined();
    expect(screen.getByText(`+${issues.length - 3} more`)).toBeDefined();
    fireEvent.click(screen.getByText(issues[0].message));
    expect(onIssue).toHaveBeenCalledWith(issues[0].nodeId);
  });

  it('shows no issue bar when everything is finished', () => {
    renderToolbar();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
