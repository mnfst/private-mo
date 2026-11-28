import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import type { WorkflowClassifierNode, WorkflowInferenceNode } from 'manifest-shared';
import {
  WorkflowClassifierForm,
  WorkflowInferenceForm,
} from '../../../src/components/workflow/WorkflowModelForms';
import { availableModel, nodeOf, privacy } from './fixtures';

function renderClassifier(patch: Partial<WorkflowClassifierNode> = {}) {
  const onChange = vi.fn();
  const onPickModel = vi.fn();
  const node = { ...nodeOf<'classifier'>(privacy(), 'privacy-check'), ...patch };
  render(() => (
    <WorkflowClassifierForm
      node={node}
      models={[availableModel()]}
      customProviders={[]}
      onPickModel={onPickModel}
      onChange={onChange}
    />
  ));
  return { onChange, onPickModel };
}

function renderInference(patch: Partial<WorkflowInferenceNode> = {}) {
  const onChange = vi.fn();
  const onPickModel = vi.fn();
  const node = { ...nodeOf<'inference'>(privacy(), 'standard'), ...patch };
  const utils = render(() => (
    <WorkflowInferenceForm
      node={node}
      models={[availableModel()]}
      customProviders={[]}
      onPickModel={onPickModel}
      onChange={onChange}
    />
  ));
  return { ...utils, onChange, onPickModel };
}

describe('WorkflowClassifierForm', () => {
  it('opens the model picker from the model button', () => {
    const { onPickModel } = renderClassifier();
    fireEvent.click(screen.getByRole('button', { name: /GPT-5/ }));
    expect(onPickModel).toHaveBeenCalledTimes(1);
  });

  it('edits one question among several, and the guidance', () => {
    const { onChange } = renderClassifier({ questions: ['Sick?', 'Sad?'] });
    fireEvent.input(screen.getByLabelText('Question 2'), { target: { value: 'Is it rude?' } });
    expect(onChange).toHaveBeenCalledWith({ questions: ['Sick?', 'Is it rude?'] });
    fireEvent.input(screen.getByLabelText('Guidance'), { target: { value: 'Be lenient.' } });
    expect(onChange).toHaveBeenCalledWith({ instruction: 'Be lenient.' });
  });

  it('adds and removes questions, up to five', () => {
    const { onChange } = renderClassifier({ questions: ['Sick?', 'Sad?'] });
    fireEvent.click(screen.getByText('Add a question'));
    expect(onChange).toHaveBeenCalledWith({ questions: ['Sick?', 'Sad?', ''] });
    fireEvent.click(screen.getByRole('button', { name: 'Remove question 1' }));
    expect(onChange).toHaveBeenCalledWith({ questions: ['Sad?'] });
  });

  it('keeps one box when there is no question, and stops offering more at five', () => {
    renderClassifier({ questions: [] });
    expect(screen.getByLabelText('Question 1')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Remove question 1' })).toBeNull();
    renderClassifier({ questions: ['a', 'b', 'c', 'd', 'e'] });
    expect(screen.getAllByText('Add a question')).toHaveLength(1);
  });

  it('shows the threshold with two decimals and reports a new one as a number', () => {
    const { onChange } = renderClassifier({ threshold: 0.5 });
    const slider = screen.getByLabelText('Take "yes" when the score is above 0.50');
    fireEvent.input(slider, { target: { value: '0.75' } });
    expect(onChange).toHaveBeenCalledWith({ threshold: 0.75 });
  });

  it('accepts a positive timeout, rounded, and ignores anything else', () => {
    const { onChange } = renderClassifier();
    const input = screen.getByLabelText('Wait at most (milliseconds)');
    fireEvent.change(input, { target: { value: '2500.6' } });
    expect(onChange).toHaveBeenCalledWith({ timeoutMs: 2501 });
    onChange.mockClear();
    fireEvent.change(input, { target: { value: '0' } });
    fireEvent.change(input, { target: { value: '' } });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('picks the branch taken on failure', () => {
    const { onChange } = renderClassifier({ onError: 'yes' });
    expect(screen.getByRole('radio', { name: 'Yes branch' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('radio', { name: 'No branch' }));
    expect(onChange).toHaveBeenCalledWith({ onError: 'no' });
  });
});

describe('WorkflowInferenceForm', () => {
  it('opens the model picker', () => {
    const { onPickModel } = renderInference();
    fireEvent.click(screen.getByRole('button', { name: /GPT-5/ }));
    expect(onPickModel).toHaveBeenCalledTimes(1);
  });

  it('offers to mark responses when none is set, and marks them private', () => {
    const { onChange } = renderInference({ metadata: {} });
    const toggle = screen.getByRole('switch', { name: 'Mark the response' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(screen.queryByLabelText('Mark key')).toBeNull();
    expect(screen.getByText(/Adds a mark to every response/)).toBeDefined();
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith({ metadata: { private: 'true' } });
  });

  it('shows the mark and the header it travels in, and removes it', () => {
    const { container, onChange } = renderInference({ metadata: { tier: 'pro' } });
    const toggle = screen.getByRole('switch', { name: 'Mark the response' });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect((screen.getByLabelText('Mark key') as HTMLInputElement).value).toBe('tier');
    expect((screen.getByLabelText('Mark value') as HTMLInputElement).value).toBe('pro');
    const codes = [...container.querySelectorAll('code')].map((c) => c.textContent);
    expect(codes).toEqual(['metadata.tier', 'x-manifest-metadata-tier']);
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith({ metadata: {} });
  });

  it('renames the mark with a cleaned key, and restores an empty one', () => {
    const { onChange } = renderInference({ metadata: { tier: 'pro' } });
    const key = screen.getByLabelText('Mark key') as HTMLInputElement;
    fireEvent.change(key, { target: { value: 'My Plan' } });
    expect(onChange).toHaveBeenCalledWith({ metadata: { myplan: 'pro' } });
    onChange.mockClear();
    fireEvent.change(key, { target: { value: '!!' } });
    expect(onChange).not.toHaveBeenCalled();
    expect(key.value).toBe('tier');
  });

  it('changes the value to printable, trimmed text, and restores an empty one', () => {
    const { onChange } = renderInference({ metadata: { tier: 'pro' } });
    const value = screen.getByLabelText('Mark value') as HTMLInputElement;
    fireEvent.change(value, { target: { value: ' goldé ' } });
    expect(onChange).toHaveBeenCalledWith({ metadata: { tier: 'gold' } });
    onChange.mockClear();
    fireEvent.change(value, { target: { value: '   ' } });
    expect(onChange).not.toHaveBeenCalled();
    expect(value.value).toBe('pro');
  });
});
