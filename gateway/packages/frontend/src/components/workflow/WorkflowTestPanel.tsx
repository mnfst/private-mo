import { For, Show, createMemo, createSignal, type Component } from 'solid-js';
import type { WorkflowDefinition, WorkflowRunResult } from 'manifest-shared';
import type { AvailableModel } from '../../services/api.js';
import { formatMs, runSummary } from '../../services/workflow-display.js';
import { IconClose, IconPlay } from './icons.js';

interface Props {
  definition: WorkflowDefinition;
  models: AvailableModel[];
  result: WorkflowRunResult | null;
  running: boolean;
  onRun: (message: string, metadata: Record<string, string>) => void;
  onClose: () => void;
}

interface Mark {
  key: string;
  value: string;
}

/** Marks the workflow's If steps look for, offered as switches on a test request. */
export function testableMarks(definition: WorkflowDefinition): Mark[] {
  const marks = new Map<string, Mark>();
  for (const node of definition.nodes) {
    if (node.type !== 'condition' || node.source !== 'metadata' || node.key === '') continue;
    const value = node.operator === 'exists' ? 'true' : node.value;
    if (value !== '') marks.set(`${node.key}=${value}`, { key: node.key, value });
  }
  return [...marks.values()];
}

interface InputProps {
  message: string;
  running: boolean;
  onInput: (text: string) => void;
  onRun: () => void;
}

/** The message to test and the button that runs it (Enter runs, Shift+Enter breaks the line). */
const TestInput: Component<InputProps> = (props) => (
  <div class="wf-test__row">
    <textarea
      class="modal-card__input wf-input wf-input--area wf-test__input"
      rows={2}
      aria-label="Message to test"
      placeholder="Write a message a user could send…"
      value={props.message}
      onInput={(event) => props.onInput(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || event.shiftKey) return;
        event.preventDefault();
        props.onRun();
      }}
    />
    <button
      type="button"
      class="btn btn--primary wf-test__run"
      disabled={props.running || props.message.trim() === ''}
      onClick={() => props.onRun()}
    >
      <IconPlay size={12} />
      <span>{props.running ? 'Running…' : 'Run'}</span>
    </button>
  </div>
);

const TestResult: Component<{ result: WorkflowRunResult; models: AvailableModel[] }> = (props) => (
  <div class="wf-test__result" classList={{ 'wf-test__result--error': !!props.result.error }}>
    <span class="wf-test__arrow">→</span>
    <span class="wf-test__summary">{runSummary(props.result, props.models)}</span>
    <span class="wf-test__time">{formatMs(props.result.durationMs)}</span>
  </div>
);

interface MarksProps {
  marks: Mark[];
  isOn: (mark: Mark) => boolean;
  onToggle: (mark: Mark) => void;
}

/** One switch per mark an If step looks for: send it with the test request or not. */
const TestMarks: Component<MarksProps> = (props) => (
  <div class="wf-test__marks">
    <For each={props.marks}>
      {(mark) => (
        <button
          type="button"
          class="wf-chip-toggle"
          classList={{ 'wf-chip-toggle--on': props.isOn(mark) }}
          role="switch"
          aria-checked={props.isOn(mark)}
          onClick={() => props.onToggle(mark)}
        >
          Send {mark.key}={mark.value}
        </button>
      )}
    </For>
  </div>
);

/** Sends a sample message through the steps before the model and shows where it ends. */
const WorkflowTestPanel: Component<Props> = (props) => {
  const [message, setMessage] = createSignal('');
  const [active, setActive] = createSignal<Record<string, string>>({});
  const marks = createMemo(() => testableMarks(props.definition));
  const isOn = (mark: Mark) => active()[mark.key] === mark.value;
  const toggle = (mark: Mark) => {
    const next = { ...active() };
    if (isOn(mark)) delete next[mark.key];
    else next[mark.key] = mark.value;
    setActive(next);
  };
  const run = () => {
    const text = message().trim();
    if (text && !props.running) props.onRun(text, active());
  };

  return (
    <section class="wf-test wf-overlay" aria-label="Test the workflow">
      <header class="wf-test__header">
        <span class="wf-test__title">Test the workflow</span>
        <span class="wf-test__hint">Runs the steps before the model. The model is not called.</span>
        <button
          type="button"
          class="wf-icon-button"
          onClick={props.onClose}
          aria-label="Close test"
        >
          <IconClose size={15} />
        </button>
      </header>
      <TestInput message={message()} running={props.running} onInput={setMessage} onRun={run} />
      <div class="wf-test__footer">
        <TestMarks marks={marks()} isOn={isOn} onToggle={toggle} />
        <Show when={props.result}>
          {(result) => <TestResult result={result()} models={props.models} />}
        </Show>
      </div>
    </section>
  );
};

export default WorkflowTestPanel;
