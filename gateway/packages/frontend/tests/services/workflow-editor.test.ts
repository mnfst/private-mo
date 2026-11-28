import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRoot, createSignal } from 'solid-js';
import {
  createDefaultWorkflow,
  createPrivacyWorkflow,
  type ModelRoute,
  type WorkflowDefinition,
  type WorkflowRunRecord,
  type WorkflowRunResult,
  type WorkflowState,
} from 'manifest-shared';

const mockGetWorkflow = vi.fn();
const mockGetWorkflowRuns = vi.fn();
const mockSaveWorkflow = vi.fn();
const mockTestWorkflow = vi.fn();
vi.mock('../../src/services/api.js', () => ({
  getWorkflow: (...args: unknown[]) => mockGetWorkflow(...args),
  getWorkflowRuns: (...args: unknown[]) => mockGetWorkflowRuns(...args),
  saveWorkflow: (...args: unknown[]) => mockSaveWorkflow(...args),
  testWorkflow: (...args: unknown[]) => mockTestWorkflow(...args),
}));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock('../../src/services/toast-store.js', () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
    warning: vi.fn(),
  },
}));

import { createWorkflowEditor, type WorkflowEditor } from '../../src/services/workflow-editor';

const ROUTE: ModelRoute = { provider: 'openai', authType: 'api_key', model: 'gpt-5' };

function state(patch: Partial<WorkflowState> = {}): WorkflowState {
  return {
    enabled: false,
    saved: true,
    definition: createDefaultWorkflow(ROUTE),
    issues: [],
    updated_at: null,
    ...patch,
  };
}

const RESULT: WorkflowRunResult = {
  steps: [
    { nodeId: 'request', type: 'start', label: '', output: 'next', durationMs: 0, detail: {} },
  ],
  inferenceNodeId: 'standard',
  route: ROUTE,
  metadata: {},
  durationMs: 3,
  error: null,
};
const RUN: WorkflowRunRecord = { id: 'r1', created_at: '', request_id: null, result: RESULT };

/** Creates an editor for `name` and waits until the workflow is loaded. */
async function setup(name = 'agent') {
  const [agentName, setAgentName] = createSignal(name);
  let editor!: WorkflowEditor;
  const dispose = createRoot((d) => {
    editor = createWorkflowEditor(agentName);
    return d;
  });
  await vi.waitFor(() => expect(editor.draft()).not.toBeNull());
  return { editor, setAgentName, dispose };
}

const nodeIds = (definition: WorkflowDefinition | null) => definition!.nodes.map((n) => n.id);

describe('createWorkflowEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetWorkflow.mockResolvedValue(state());
    mockGetWorkflowRuns.mockResolvedValue([RUN]);
  });

  it('loads the workflow and the 15 latest runs of the harness', async () => {
    const { editor } = await setup('my-agent');
    expect(mockGetWorkflow.mock.calls[0][0]).toBe('my-agent');
    expect(mockGetWorkflowRuns).toHaveBeenCalledWith('my-agent', 15);
    await vi.waitFor(() => expect(editor.runs()).toEqual([RUN]));
    expect(editor.draft()).toEqual(createDefaultWorkflow(ROUTE));
    expect(editor.layout()?.items.length).toBeGreaterThan(0);
    expect(editor.enabled()).toBe(false);
    expect(editor.dirty()).toBe(false);
    expect(editor.issues()).toEqual([]);
  });

  it('counts a generated workflow that was never saved as unsaved', async () => {
    mockGetWorkflow.mockResolvedValue(state({ saved: false }));
    const { editor } = await setup();
    expect(editor.dirty()).toBe(true);
  });

  it('adds a step, selects it and reports what is left to finish', async () => {
    const { editor } = await setup();
    editor.add({ nodeId: 'request', port: 'next' }, 'condition');
    const added = editor.selectedNode();
    expect(added?.type).toBe('condition');
    expect(editor.selectedId()).toBe(added?.id);
    expect(editor.dirty()).toBe(true);
    expect(editor.issues().some((i) => i.nodeId === added?.id)).toBe(true);
  });

  it('keeps the selection when a step cannot be added there', async () => {
    const { editor } = await setup();
    editor.select('standard');
    editor.add({ nodeId: 'missing', port: 'next' }, 'condition');
    expect(editor.selectedId()).toBe('standard');
  });

  it('changes, swaps, connects and removes steps on the draft', async () => {
    mockGetWorkflow.mockResolvedValue(
      state({
        definition: createPrivacyWorkflow({ standard: ROUTE, private: ROUTE, classifier: ROUTE }),
      }),
    );
    const { editor } = await setup();
    const find = (id: string) => editor.draft()!.nodes.find((n) => n.id === id)!;

    editor.change('standard', { label: 'Cheap model' });
    expect(find('standard').label).toBe('Cheap model');

    editor.swap('privacy-check');
    expect(find('privacy-check').outputs).toEqual({ yes: 'standard', no: 'private' });

    editor.connect({ nodeId: 'already-private', port: 'true' }, 'standard');
    expect(find('already-private').outputs.true).toBe('standard');

    editor.select('privacy-check');
    editor.remove('privacy-check');
    expect(nodeIds(editor.draft())).not.toContain('privacy-check');
    expect(editor.selectedId()).toBeNull();
  });

  it('discards the draft back to the saved workflow', async () => {
    const { editor } = await setup();
    editor.change('standard', { label: 'Other' });
    editor.select('standard');
    editor.discard();
    expect(editor.draft()).toEqual(createDefaultWorkflow(ROUTE));
    expect(editor.dirty()).toBe(false);
    expect(editor.selectedId()).toBeNull();
  });

  it('replaces the draft with the privacy template, keeping the first model', async () => {
    const { editor } = await setup();
    editor.applyPrivacyTemplate();
    expect(editor.draft()).toEqual(
      createPrivacyWorkflow({ standard: ROUTE, private: null, classifier: null }),
    );
    expect(mockToastSuccess).toHaveBeenCalledWith(
      'Privacy template added. Choose its models, then save.',
    );
  });

  it('uses no model in the template when the draft has none', async () => {
    mockGetWorkflow.mockResolvedValue(state({ definition: createDefaultWorkflow(null) }));
    const { editor } = await setup();
    editor.applyPrivacyTemplate();
    const standard = editor.draft()!.nodes.find((n) => n.id === 'standard');
    expect(standard && 'route' in standard ? standard.route : 'x').toBeNull();
  });

  it('resets the selection and the shown run when the harness changes', async () => {
    const { editor, setAgentName } = await setup('a');
    editor.select('standard');
    editor.showRun(RUN);
    setAgentName('b');
    expect(editor.selectedId()).toBeNull();
    expect(editor.selectedRun()).toBeNull();
    await vi.waitFor(() => expect(mockGetWorkflow.mock.calls.at(-1)?.[0]).toBe('b'));
  });

  it('keeps an empty draft, without throwing, when the workflow cannot be loaded', async () => {
    mockGetWorkflow.mockRejectedValue(new Error('down'));
    let editor!: WorkflowEditor;
    createRoot(() => {
      editor = createWorkflowEditor(() => 'a');
    });
    await vi.waitFor(() => expect(editor.state.error).toBeInstanceOf(Error));
    expect(editor.draft()).toBeNull();
    expect(editor.enabled()).toBe(false);
    expect(editor.dirty()).toBe(false);
  });

  it('does nothing before the workflow has loaded', async () => {
    mockGetWorkflow.mockReturnValue(new Promise(() => {}));
    let editor!: WorkflowEditor;
    createRoot(() => {
      editor = createWorkflowEditor(() => 'a');
    });
    editor.add({ nodeId: 'request', port: 'next' }, 'condition');
    editor.connect({ nodeId: 'request', port: 'next' }, 'standard');
    editor.change('standard', { label: 'x' });
    editor.swap('standard');
    editor.remove('standard');
    editor.discard();
    editor.applyPrivacyTemplate();
    await editor.save();
    await editor.test('x', {});
    expect(editor.draft()).toBeNull();
    expect(editor.layout()).toBeNull();
    expect(editor.selectedNode()).toBeUndefined();
    expect(editor.dirty()).toBe(false);
    expect(editor.enabled()).toBe(false);
    expect(mockSaveWorkflow).not.toHaveBeenCalled();
    expect(mockTestWorkflow).not.toHaveBeenCalled();
  });
});
