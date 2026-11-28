import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRoot, createSignal } from 'solid-js';
import {
  createDefaultWorkflow,
  type ModelRoute,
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

describe('createWorkflowEditor: saving, testing and runs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetWorkflow.mockResolvedValue(state());
    mockGetWorkflowRuns.mockResolvedValue([RUN]);
  });

  it('saves a complete draft switched on', async () => {
    const saved = state({ definition: { ...createDefaultWorkflow(ROUTE), start: 'request' } });
    mockSaveWorkflow.mockResolvedValue(saved);
    const { editor } = await setup('a');
    editor.change('standard', { label: 'Renamed' });
    await editor.save();
    expect(mockSaveWorkflow).toHaveBeenCalledWith('a', expect.any(Object), true);
    expect(mockSaveWorkflow.mock.calls[0][1].nodes[1].label).toBe('Renamed');
    expect(editor.draft()).toEqual(saved.definition);
    expect(editor.busy()).toBeNull();
    expect(mockToastSuccess).toHaveBeenCalledWith('Workflow saved and running');
  });

  it('saves an unfinished draft switched off', async () => {
    mockSaveWorkflow.mockResolvedValue(state());
    const { editor } = await setup('a');
    editor.change('standard', { route: null });
    await editor.save();
    expect(mockSaveWorkflow).toHaveBeenCalledWith('a', expect.any(Object), false);
    expect(mockToastSuccess).toHaveBeenCalledWith('Workflow saved, not running yet');
  });

  it('ignores a second save while one is running', async () => {
    let finish!: (value: WorkflowState) => void;
    mockSaveWorkflow.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { editor } = await setup();
    const first = editor.save();
    expect(editor.busy()).toBe('save');
    await editor.save();
    finish(state());
    await first;
    expect(mockSaveWorkflow).toHaveBeenCalledTimes(1);
  });

  it('stays quiet when a save fails, the API client already reported it', async () => {
    mockSaveWorkflow.mockRejectedValue(new Error('nope'));
    const { editor } = await setup();
    await editor.save();
    expect(mockToastSuccess).not.toHaveBeenCalled();
    expect(editor.busy()).toBeNull();
  });

  it('switches a complete workflow on', async () => {
    mockSaveWorkflow.mockResolvedValue(state({ enabled: true }));
    const { editor } = await setup('a');
    await editor.toggle();
    expect(mockSaveWorkflow).toHaveBeenCalledWith('a', expect.any(Object), true);
    expect(editor.enabled()).toBe(true);
    expect(mockToastSuccess).toHaveBeenCalledWith('Workflow switched on');
  });

  it('refuses to switch on a workflow with unfinished steps', async () => {
    mockGetWorkflow.mockResolvedValue(state({ definition: createDefaultWorkflow(null) }));
    const { editor } = await setup();
    await editor.toggle();
    expect(mockSaveWorkflow).not.toHaveBeenCalled();
    expect(mockToastError).toHaveBeenCalledWith(
      'Finish the steps marked on the canvas before switching the workflow on.',
    );
  });

  it('switches an active workflow off', async () => {
    mockGetWorkflow.mockResolvedValue(state({ enabled: true }));
    mockSaveWorkflow.mockResolvedValue(state({ enabled: false }));
    const { editor } = await setup('a');
    await editor.toggle();
    expect(mockSaveWorkflow).toHaveBeenCalledWith('a', expect.any(Object), false);
    expect(mockToastSuccess).toHaveBeenCalledWith('Workflow switched off');
  });

  it('tests the draft and lights the path of the result', async () => {
    mockTestWorkflow.mockResolvedValue(RESULT);
    const { editor } = await setup('a');
    await editor.test('hello', { private: 'true' });
    expect(mockTestWorkflow).toHaveBeenCalledWith('a', {
      definition: createDefaultWorkflow(ROUTE),
      message: 'hello',
      metadata: { private: 'true' },
    });
    expect(editor.testResult()).toEqual(RESULT);
    expect(editor.shownResult()).toEqual(RESULT);
    expect(editor.highlight().nodes.has('request')).toBe(true);
    expect(editor.busy()).toBeNull();
  });

  it('clears the result when a test fails and ignores a test while busy', async () => {
    mockTestWorkflow.mockRejectedValueOnce(new Error('fail'));
    const { editor } = await setup();
    await editor.test('x', {});
    expect(editor.testResult()).toBeNull();

    let finish!: (value: WorkflowRunResult) => void;
    mockTestWorkflow.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const running = editor.test('x', {});
    expect(editor.busy()).toBe('test');
    await editor.test('y', {});
    finish(RESULT);
    await running;
    expect(mockTestWorkflow).toHaveBeenCalledTimes(2);
  });

  it('shows a recorded run instead of the test result, and clears it', async () => {
    mockTestWorkflow.mockResolvedValue({ ...RESULT, durationMs: 99 });
    const { editor } = await setup();
    await editor.test('x', {});
    editor.showRun(RUN);
    expect(editor.testResult()).toBeNull();
    expect(editor.selectedRun()).toEqual(RUN);
    expect(editor.shownResult()).toEqual(RESULT);
    editor.clearRun();
    expect(editor.selectedRun()).toBeNull();
    expect(editor.shownResult()).toBeNull();
  });

  it('forgets the shown run when the flow is edited', async () => {
    const { editor } = await setup();
    editor.showRun(RUN);
    editor.change('standard', { label: 'x' });
    expect(editor.selectedRun()).toBeNull();
  });
});
