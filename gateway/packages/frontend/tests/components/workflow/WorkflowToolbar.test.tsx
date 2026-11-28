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
  const handlers = {
    onSave: vi.fn(),
    onDiscard: vi.fn(),
    onToggle: vi.fn(),
    onTemplate: vi.fn(),
    onConnect: vi.fn(),
    onIssue: vi.fn(),
  };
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
  const active = screen.getByRole('switch', { name: 'Active' }) as HTMLButtonElement;
  return { ...utils, ...handlers, save, active };
}

const issues: WorkflowIssue[] = [
  ...workflowIssues(privacy(null)),
  { nodeId: 'standard', port: null, code: 'missing_key', message: 'Fourth issue' },
  { nodeId: 'standard', port: null, code: 'missing_value', message: 'Fifth issue' },
];

describe('WorkflowToolbar', () => {
  it('shows an inactive workflow with nothing to save', () => {
    const { save, active } = renderToolbar();
    expect(screen.getByText('Off')).toBeDefined();
    expect(screen.getByText(/requests follow the Routing tab/)).toBeDefined();
    expect(active.getAttribute('aria-checked')).toBe('false');
    expect(save.disabled).toBe(true);
    expect(screen.queryByText('Unsaved changes')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Discard' })).toBeNull();
  });

  it('shows an active workflow', () => {
    const { active } = renderToolbar({ enabled: true });
    expect(screen.getByText('On')).toBeDefined();
    expect(screen.getByText(/Every request to this harness follows these steps/)).toBeDefined();
    expect(active.getAttribute('aria-checked')).toBe('true');
  });

  it('saves and discards unsaved changes', () => {
    const { save, onSave, onDiscard } = renderToolbar({ dirty: true });
    expect(screen.getByText('Unsaved changes')).toBeDefined();
    expect(save.disabled).toBe(false);
    expect(save.classList.contains('btn--primary')).toBe(true);
    fireEvent.click(save);
    expect(onSave).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it('offers no discard for a workflow that was never saved', () => {
    renderToolbar({ dirty: true, saved: false });
    expect(screen.queryByRole('button', { name: 'Discard' })).toBeNull();
  });

  it('locks saving and the switch while saving', () => {
    const { save, active } = renderToolbar({ dirty: true, saving: true });
    expect(save.textContent).toBe('Saving…');
    expect(save.disabled).toBe(true);
    expect(active.disabled).toBe(true);
  });

  it('toggles, applies the template and opens the app instructions', () => {
    const { active, onToggle, onTemplate, onConnect } = renderToolbar();
    fireEvent.click(active);
    expect(onToggle).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Privacy template' }));
    expect(onTemplate).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Connect your app' }));
    expect(onConnect).toHaveBeenCalledTimes(1);
  });

  it('lists the first three issues and counts the rest', () => {
    renderToolbar({ issues });
    expect(screen.getByRole('status').textContent).toContain('To finish before switching on:');
    expect(screen.getByText(issues[0].message)).toBeDefined();
    expect(screen.queryByText(issues[3].message)).toBeNull();
    expect(screen.getByText(`+${issues.length - 3} more`)).toBeDefined();
  });

  it('jumps to the step of an issue', () => {
    const { onIssue } = renderToolbar({ issues: issues.slice(0, 1) });
    fireEvent.click(screen.getByText(issues[0].message));
    expect(onIssue).toHaveBeenCalledWith(issues[0].nodeId);
    expect(screen.queryByText(/more$/)).toBeNull();
  });

  it('shows no issue bar when everything is finished', () => {
    renderToolbar();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
