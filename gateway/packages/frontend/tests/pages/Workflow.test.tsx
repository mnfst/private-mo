import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import {
  createDefaultWorkflow,
  createPrivacyWorkflow,
  type ModelRoute,
  type WorkflowRunRecord,
  type WorkflowState,
} from 'manifest-shared';

const ROUTE: ModelRoute = { provider: 'openai', authType: 'api_key', model: 'gpt-5' };

const api = {
  getWorkflow: vi.fn(),
  getWorkflowRuns: vi.fn(),
  saveWorkflow: vi.fn(),
  testWorkflow: vi.fn(),
  getAvailableModels: vi.fn(),
  getProviders: vi.fn(),
  getCustomProviders: vi.fn(),
};
vi.mock('../../src/services/api.js', () => ({
  getWorkflow: (...a: unknown[]) => api.getWorkflow(...a),
  getWorkflowRuns: (...a: unknown[]) => api.getWorkflowRuns(...a),
  saveWorkflow: (...a: unknown[]) => api.saveWorkflow(...a),
  testWorkflow: (...a: unknown[]) => api.testWorkflow(...a),
  getAvailableModels: (...a: unknown[]) => api.getAvailableModels(...a),
  getProviders: (...a: unknown[]) => api.getProviders(...a),
  getCustomProviders: (...a: unknown[]) => api.getCustomProviders(...a),
}));
vi.mock('../../src/services/toast-store.js', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));
const [ping, setPing] = createSignal(0);
vi.mock('../../src/services/sse.js', () => ({ messagePing: () => ping() }));
const mockNavigate = vi.fn();
const mockParams = { agentName: 'my%20agent' };
vi.mock('@solidjs/router', () => ({
  useParams: () => mockParams,
  useNavigate: () => mockNavigate,
}));
vi.mock('@solidjs/meta', () => ({
  Title: (props: { children: unknown }) => <title>{props.children as string}</title>,
}));
vi.mock('../../src/components/CodeBlock.jsx', () => ({
  default: (props: { code: string }) => <pre>{props.code}</pre>,
}));

vi.mock('../../src/components/ModelPickerModal.jsx', () => ({
  default: (props: {
    tierId: string;
    agentName: string;
    tiers: { override_route: ModelRoute | null }[];
    models: unknown[];
    customProviders: unknown[];
    connectedProviders: unknown[];
    onSelect: (tierId: string, model: string, provider: string, authType?: string) => void;
    onClose: () => void;
    onConnectProviders: () => void;
    onProviderRefreshed: () => void;
  }) => (
    <div role="dialog" aria-label="Model picker">
      <span data-testid="picker-tier">{props.tierId}</span>
      <span data-testid="picker-agent">{props.agentName}</span>
      <span data-testid="picker-catalog">
        {props.models.length}/{props.customProviders.length}/{props.connectedProviders.length}
      </span>
      <span data-testid="picker-current">{props.tiers[0].override_route?.model ?? 'none'}</span>
      <button onClick={() => props.onSelect(props.tierId, 'claude-x', 'anthropic', 'subscription')}>
        pick claude
      </button>
      <button onClick={() => props.onSelect(props.tierId, 'mistral-x', 'mistral')}>
        pick mistral
      </button>
      <button onClick={() => props.onClose()}>close picker</button>
      <button onClick={() => props.onConnectProviders()}>connect providers</button>
      <button onClick={() => props.onProviderRefreshed()}>refreshed</button>
    </div>
  ),
}));

import Workflow from '../../src/pages/Workflow';

function state(patch: Partial<WorkflowState> = {}): WorkflowState {
  return {
    enabled: false,
    saved: true,
    definition: createPrivacyWorkflow({ standard: ROUTE, private: ROUTE, classifier: ROUTE }),
    issues: [],
    updated_at: null,
    ...patch,
  };
}

const RUN: WorkflowRunRecord = {
  id: 'run-1',
  created_at: new Date().toISOString(),
  request_id: null,
  result: {
    steps: [
      {
        nodeId: 'already-private',
        type: 'condition',
        label: 'Already private?',
        output: 'true',
        durationMs: 1,
        detail: {},
      },
    ],
    inferenceNodeId: 'private',
    route: ROUTE,
    metadata: {},
    durationMs: 5,
    error: null,
  },
};

async function renderPage() {
  const utils = render(() => <Workflow />);
  await screen.findByRole('button', { name: 'Model: Standard model' });
  return utils;
}

const card = (name: string) => screen.getByRole('button', { name });
/** The model button of the open settings panel. */
const modelButton = () => within(screen.getByRole('dialog')).getByRole('button', { name: /gpt-5/ });

describe('Workflow page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockParams.agentName = 'my%20agent';
    api.getWorkflow.mockResolvedValue(state());
    api.getWorkflowRuns.mockResolvedValue([RUN]);
    api.getAvailableModels.mockResolvedValue([]);
    api.getProviders.mockResolvedValue([{ id: 'openai' }]);
    api.getCustomProviders.mockResolvedValue([]);
  });

  it('loads the workflow of the harness named in the URL', async () => {
    await renderPage();
    expect(api.getWorkflow.mock.calls[0][0]).toBe('my agent');
    // The page title comes from the page frame; the toolbar adds no second heading.
    expect(screen.queryByRole('heading', { name: 'Workflow' })).toBeNull();
    expect(await screen.findByText('Already private?: true')).toBeDefined();
  });

  it('shows a placeholder while the workflow loads', () => {
    api.getWorkflow.mockReturnValue(new Promise(() => {}));
    const { container } = render(() => <Workflow />);
    expect(container.querySelector('.wf-canvas--loading')).not.toBeNull();
  });

  it('shows the error and retries', async () => {
    api.getWorkflow.mockRejectedValueOnce(new Error('Workflow unavailable'));
    render(() => <Workflow />);
    expect(await screen.findByText('Workflow unavailable')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('button', { name: 'Model: Standard model' });
    expect(api.getWorkflow).toHaveBeenCalledTimes(2);
  });

  it('still shows the canvas when the runs and the models cannot be loaded', async () => {
    api.getWorkflowRuns.mockRejectedValue(new Error('runs down'));
    api.getAvailableModels.mockRejectedValue(new Error('models down'));
    api.getProviders.mockRejectedValue(new Error('providers down'));
    api.getCustomProviders.mockRejectedValue(new Error('custom down'));
    await renderPage();
    expect(await screen.findByText(/No request has gone through this workflow yet/)).toBeDefined();
    // Steps show their name only; the model lives in the side drawer.
    expect(card('Model: Standard model').textContent).not.toContain('gpt-5');
  });

  it('opens the settings of a step, edits, swaps and deletes it', async () => {
    await renderPage();
    fireEvent.click(card('If: Already private?'));
    const name = screen.getByLabelText('Name');
    fireEvent.input(name, { target: { value: 'Marked?' } });
    expect(card('If: Marked?')).toBeDefined();
    expect(screen.getByText('Unsaved changes')).toBeDefined();
    fireEvent.click(screen.getByText('Swap true and false'));
    fireEvent.click(screen.getByText('Delete step'));
    expect(screen.queryByRole('button', { name: 'If: Marked?' })).toBeNull();
    expect(screen.queryByLabelText('Name')).toBeNull();
  });

  it('closes the settings panel', async () => {
    await renderPage();
    fireEvent.click(card('Model: Standard model'));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('picks a model for a step with the model picker', async () => {
    await renderPage();
    fireEvent.click(card('Model: Standard model'));
    fireEvent.click(modelButton());
    expect((await screen.findByTestId('picker-tier')).textContent).toBe('workflow-step:standard');
    expect(screen.getByTestId('picker-agent').textContent).toBe('my agent');
    expect(screen.getByTestId('picker-current').textContent).toBe('gpt-5');
    expect(screen.getByTestId('picker-catalog').textContent).toBe('0/0/1');
    fireEvent.click(screen.getByText('pick claude'));
    expect(screen.queryByRole('dialog', { name: 'Model picker' })).toBeNull();
    expect(screen.getByRole('button', { name: /claude-x/ })).toBeDefined();
  });

  it('saves a picked model, paid with an API key unless the picker says otherwise', async () => {
    api.saveWorkflow.mockImplementation(async (_name, definition) => state({ definition }));
    await renderPage();
    fireEvent.click(card('AI check: Private matter?'));
    fireEvent.click(modelButton());
    fireEvent.click(await screen.findByText('pick mistral'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.saveWorkflow).toHaveBeenCalled());
    const [name, definition, enabled] = api.saveWorkflow.mock.calls[0];
    expect(name).toBe('my agent');
    // A complete workflow runs as soon as it is saved.
    expect(enabled).toBe(true);
    const check = definition.nodes.find((n: { id: string }) => n.id === 'privacy-check');
    expect(check.route).toEqual({
      provider: 'mistral',
      authType: 'api_key',
      model: 'mistral-x',
      keyLabel: null,
    });
    await waitFor(() => expect(screen.queryByText('Unsaved changes')).toBeNull());
  });

  it('closes the picker, links to the providers and refreshes the catalog', async () => {
    mockParams.agentName = 'my-agent';
    await renderPage();
    fireEvent.click(card('Model: Standard model'));
    fireEvent.click(modelButton());
    fireEvent.click(await screen.findByText('connect providers'));
    expect(mockNavigate).toHaveBeenCalledWith('/harnesses/my-agent/providers');
    fireEvent.click(screen.getByText('refreshed'));
    await waitFor(() => expect(api.getAvailableModels).toHaveBeenCalledTimes(2));
    expect(api.getProviders).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByText('close picker'));
    expect(screen.queryByRole('dialog', { name: 'Model picker' })).toBeNull();
  });

  it('tests a message and closes the test box', async () => {
    api.testWorkflow.mockResolvedValue({ ...RUN.result, durationMs: 42 });
    const { container } = await renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Test workflow' }));
    const input = screen.getByLabelText('Message to test');
    fireEvent.input(input, { target: { value: 'hello' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(await screen.findByText('42 ms')).toBeDefined();
    expect(api.testWorkflow.mock.calls[0][1].message).toBe('hello');
    expect(container.querySelector('.wf-node--traced')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close test' }));
    expect(screen.getByRole('button', { name: 'Test workflow' })).toBeDefined();
    expect(container.querySelector('.wf-node--traced')).toBeNull();
  });

  it('lights the path of a recent request and refreshes the list', async () => {
    const { container } = await renderPage();
    fireEvent.click(await screen.findByText('Already private?: true'));
    expect(container.querySelector('.wf-node--traced')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(api.getWorkflowRuns).toHaveBeenCalledTimes(2));
    setPing((n) => n + 1);
    await waitFor(() => expect(api.getWorkflowRuns).toHaveBeenCalledTimes(3));
  });

  it('opens the step an issue points to', async () => {
    const base = state();
    const definition = {
      ...base.definition,
      nodes: base.definition.nodes.map((n) => (n.id === 'standard' ? { ...n, route: null } : n)),
    } as typeof base.definition;
    api.getWorkflow.mockResolvedValue(state({ definition }));
    await renderPage();
    const issue = within(screen.getByRole('status')).getAllByRole('button')[0];
    fireEvent.click(issue);
    expect(screen.getByRole('dialog', { name: 'Model settings' })).toBeDefined();
  });

  it('discards unsaved changes', async () => {
    await renderPage();
    fireEvent.click(card('If: Already private?'));
    fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'Marked?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(screen.queryByText('Unsaved changes')).toBeNull();
    expect(card('If: Already private?')).toBeDefined();
  });

  it('runs a complete workflow once saved', async () => {
    api.saveWorkflow.mockResolvedValue(state({ enabled: true }));
    await renderPage();
    fireEvent.click(card('If: Already private?'));
    fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'Marked?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Running');
    expect(api.saveWorkflow.mock.calls[0][2]).toBe(true);
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('adds a step from the canvas', async () => {
    await renderPage();
    fireEvent.click(screen.getAllByRole('button', { name: 'Add a step here' })[0]);
    fireEvent.click(screen.getByText('Branch on metadata or a header'));
    expect(screen.getByRole('dialog', { name: 'If settings' })).toBeDefined();
  });
});
