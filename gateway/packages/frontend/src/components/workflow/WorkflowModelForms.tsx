import { Index, Show, type Component } from 'solid-js';
import {
  WORKFLOW_LIMITS,
  WORKFLOW_PRIVATE_KEY,
  WORKFLOW_PRIVATE_VALUE,
  workflowMetadataHeader,
  type WorkflowClassifierFailureOutput,
  type WorkflowClassifierNode,
  type WorkflowInferenceNode,
} from 'manifest-shared';
import type { AvailableModel, CustomProviderData } from '../../services/api.js';
import { Field, ModelButton, Segmented } from './WorkflowFields.js';
import { IconClose, IconPlus } from './icons.js';

interface ModelFormProps {
  models: AvailableModel[];
  customProviders: CustomProviderData[];
  onPickModel: () => void;
}

interface ClassifierProps extends ModelFormProps {
  node: WorkflowClassifierNode;
  onChange: (patch: Partial<WorkflowClassifierNode>) => void;
}

const FAILURE_BRANCHES: { value: WorkflowClassifierFailureOutput; label: string }[] = [
  { value: 'yes', label: 'Yes branch' },
  { value: 'no', label: 'No branch' },
];

interface QuestionProps {
  index: number;
  value: string;
  removable: boolean;
  onInput: (value: string) => void;
  onRemove: () => void;
}

const QuestionInput: Component<QuestionProps> = (props) => (
  <div class="wf-question">
    <textarea
      class="modal-card__input wf-input wf-input--area"
      rows={2}
      aria-label={`Question ${props.index + 1}`}
      maxLength={WORKFLOW_LIMITS.text}
      value={props.value}
      onInput={(event) => props.onInput(event.currentTarget.value)}
    />
    <Show when={props.removable}>
      <button
        type="button"
        class="wf-icon-button"
        aria-label={`Remove question ${props.index + 1}`}
        onClick={() => props.onRemove()}
      >
        <IconClose size={14} />
      </button>
    </Show>
  </div>
);

/** What the classifier is asked: one call per question, the highest score counts. */
const ClassifierPrompt: Component<Pick<ClassifierProps, 'node' | 'onChange'>> = (props) => {
  // An emptied list still shows one box to type in.
  const questions = () => (props.node.questions.length > 0 ? props.node.questions : ['']);
  const set = (next: string[]) => props.onChange({ questions: next });
  return (
    <>
      <Field
        label="Questions"
        hint="Yes/no questions about the last user message, asked at the same time. The highest score counts."
      >
        <Index each={questions()}>
          {(question, index) => (
            <QuestionInput
              index={index}
              value={question()}
              removable={questions().length > 1}
              onInput={(value) => set(questions().map((q, i) => (i === index ? value : q)))}
              onRemove={() => set(questions().filter((_, i) => i !== index))}
            />
          )}
        </Index>
        <Show when={questions().length < WORKFLOW_LIMITS.questions}>
          <button type="button" class="wf-text-button" onClick={() => set([...questions(), ''])}>
            <IconPlus size={13} />
            Add a question
          </button>
        </Show>
      </Field>
      <Field label="Guidance" for="wf-classifier-instruction" hint="Context and how strict to be.">
        <textarea
          id="wf-classifier-instruction"
          class="modal-card__input wf-input wf-input--area"
          rows={2}
          maxLength={WORKFLOW_LIMITS.text}
          value={props.node.instruction}
          onInput={(event) => props.onChange({ instruction: event.currentTarget.value })}
        />
      </Field>
    </>
  );
};

/** When the answer counts as "yes", and what happens when no answer comes. */
const ClassifierLimits: Component<Pick<ClassifierProps, 'node' | 'onChange'>> = (props) => (
  <>
    <Field
      label={`Take "yes" when the score is above ${props.node.threshold.toFixed(2)}`}
      for="wf-classifier-threshold"
    >
      <input
        id="wf-classifier-threshold"
        class="wf-range"
        type="range"
        min="0.01"
        max="0.99"
        step="0.01"
        value={props.node.threshold}
        onInput={(event) => props.onChange({ threshold: Number(event.currentTarget.value) })}
      />
    </Field>
    <Field label="Wait at most (milliseconds)" for="wf-classifier-timeout">
      <input
        id="wf-classifier-timeout"
        class="modal-card__input wf-input"
        type="number"
        min={WORKFLOW_LIMITS.timeoutMin}
        max={WORKFLOW_LIMITS.timeoutMax}
        step="100"
        value={props.node.timeoutMs}
        onChange={(event) => {
          const value = Number(event.currentTarget.value);
          if (Number.isFinite(value) && value > 0) props.onChange({ timeoutMs: Math.round(value) });
        }}
      />
    </Field>
    <Field
      label="If it fails or takes too long, take the"
      hint="Pick the branch that is safe when there is no answer."
    >
      <Segmented
        label="Branch on failure"
        value={props.node.onError}
        options={FAILURE_BRANCHES}
        onChange={(onError) => props.onChange({ onError })}
      />
    </Field>
  </>
);

export const WorkflowClassifierForm: Component<ClassifierProps> = (props) => (
  <>
    <Field
      label="Model that answers"
      hint="Shieldstral returns a score from 0 to 1. Any other model is read as a plain yes or no."
    >
      <ModelButton
        route={props.node.route}
        models={props.models}
        customProviders={props.customProviders}
        onClick={props.onPickModel}
      />
    </Field>
    <ClassifierPrompt node={props.node} onChange={props.onChange} />
    <ClassifierLimits node={props.node} onChange={props.onChange} />
  </>
);

interface InferenceProps extends ModelFormProps {
  node: WorkflowInferenceNode;
  onChange: (patch: Partial<WorkflowInferenceNode>) => void;
}

type Mark = [key: string, value: string];

function cleanKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 32);
}

function cleanValue(raw: string): string {
  return raw.replace(/[^\x20-\x7E]/g, '').slice(0, 128);
}

/** Key and value of the mark. An emptied field goes back to what it held. */
const MarkInputs: Component<{ mark: Mark; onSet: (key: string, value: string) => void }> = (
  props,
) => (
  <div class="wf-pair">
    <input
      class="modal-card__input wf-input"
      type="text"
      aria-label="Mark key"
      autocomplete="off"
      spellcheck={false}
      value={props.mark[0]}
      onChange={(event) => {
        const key = cleanKey(event.currentTarget.value);
        if (key) props.onSet(key, props.mark[1]);
        else event.currentTarget.value = props.mark[0];
      }}
    />
    <span class="wf-pair__equals">=</span>
    <input
      class="modal-card__input wf-input"
      type="text"
      aria-label="Mark value"
      autocomplete="off"
      spellcheck={false}
      value={props.mark[1]}
      onChange={(event) => {
        const value = cleanValue(event.currentTarget.value).trim();
        if (value) props.onSet(props.mark[0], value);
        else event.currentTarget.value = props.mark[1];
      }}
    />
  </div>
);

const MarkHint: Component<{ mark: Mark | undefined }> = (props) => (
  <p class="wf-field__hint">
    <Show
      when={props.mark}
      fallback="Adds a mark to every response from this model, for your app to send back on the next turn."
    >
      {(mark) => (
        <>
          Every response from this model carries <code>metadata.{mark()[0]}</code> in its body and a{' '}
          <code>{workflowMetadataHeader(mark()[0])}</code> header. Send it back on the next turn so
          an If step can read it.
        </>
      )}
    </Show>
  </p>
);

/** The mark a model adds to its responses, which keeps a conversation on it. */
const ResponseMark: Component<Pick<InferenceProps, 'node' | 'onChange'>> = (props) => {
  const mark = () => Object.entries(props.node.metadata)[0] as Mark | undefined;
  const setMark = (key: string, value: string) => props.onChange({ metadata: { [key]: value } });
  const toggle = () =>
    mark()
      ? props.onChange({ metadata: {} })
      : setMark(WORKFLOW_PRIVATE_KEY, WORKFLOW_PRIVATE_VALUE);
  return (
    <div class="wf-field">
      <div class="wf-field__row">
        <span class="wf-field__label">Mark the response</span>
        <button
          type="button"
          class="settings-switch"
          classList={{ 'settings-switch--on': mark() !== undefined }}
          role="switch"
          aria-checked={mark() !== undefined}
          aria-label="Mark the response"
          onClick={toggle}
        >
          <span class="settings-switch__track">
            <span class="settings-switch__thumb" />
          </span>
        </button>
      </div>
      <Show when={mark()}>{(pair) => <MarkInputs mark={pair()} onSet={setMark} />}</Show>
      <MarkHint mark={mark()} />
    </div>
  );
};

export const WorkflowInferenceForm: Component<InferenceProps> = (props) => (
  <>
    <Field label="Model">
      <ModelButton
        route={props.node.route}
        models={props.models}
        customProviders={props.customProviders}
        onClick={props.onPickModel}
      />
    </Field>
    <ResponseMark node={props.node} onChange={props.onChange} />
  </>
);
