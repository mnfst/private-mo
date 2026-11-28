import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createConditionNode, type WorkflowConditionNode } from 'manifest-shared';
import WorkflowConditionForm, {
  sanitizeConditionKey,
} from '../../../src/components/workflow/WorkflowConditionForm';

function renderForm(patch: Partial<WorkflowConditionNode> = {}) {
  const onChange = vi.fn();
  const node = { ...createConditionNode('c'), ...patch };
  const utils = render(() => <WorkflowConditionForm node={node} onChange={onChange} />);
  return { ...utils, onChange };
}

describe('sanitizeConditionKey', () => {
  it('keeps lower-case letters, digits, dashes and underscores in a metadata key', () => {
    expect(sanitizeConditionKey('My_Key-1 !', 'metadata')).toBe('my_key-1');
    expect(sanitizeConditionKey('a'.repeat(40), 'metadata')).toHaveLength(32);
  });

  it('drops underscores from a header name and allows 64 characters', () => {
    expect(sanitizeConditionKey('X_Plan-Id', 'header')).toBe('xplan-id');
    expect(sanitizeConditionKey('a'.repeat(80), 'header')).toHaveLength(64);
  });
});

describe('WorkflowConditionForm', () => {
  it('reads metadata by default and explains where the key comes from', () => {
    const { container } = renderForm();
    expect(screen.getByLabelText('Metadata key').getAttribute('placeholder')).toBe('private');
    const codes = [...container.querySelectorAll('code')].map((c) => c.textContent);
    expect(codes).toEqual(['metadata.private', 'x-manifest-metadata-private']);
  });

  it('explains the chosen key, and the header a header check reads', () => {
    const metadata = renderForm({ key: 'tier' }).container;
    expect(metadata.querySelector('code')?.textContent).toBe('metadata.tier');
    const header = renderForm({ source: 'header', key: '' }).container;
    expect(header.querySelector('label[for="wf-condition-key"]')?.textContent).toBe('Header name');
    expect(header.querySelector('#wf-condition-key')?.getAttribute('placeholder')).toBe('x-plan');
    expect(header.textContent).toContain('Read from the x-plan header of the request.');
  });

  it('switches to a header and cleans the key for it', () => {
    const { onChange } = renderForm({ key: 'my_key' });
    fireEvent.click(screen.getByRole('radio', { name: 'Header' }));
    expect(onChange).toHaveBeenCalledWith({ source: 'header', key: 'mykey' });
  });

  it('cleans what is typed as the key', () => {
    const { onChange } = renderForm();
    fireEvent.input(screen.getByLabelText('Metadata key'), { target: { value: 'Is Private' } });
    expect(onChange).toHaveBeenCalledWith({ key: 'isprivate' });
  });

  it('changes the operator', () => {
    const { onChange } = renderForm();
    fireEvent.click(screen.getByRole('radio', { name: 'Contains' }));
    expect(onChange).toHaveBeenCalledWith({ operator: 'contains' });
  });

  it('edits the value to compare with', () => {
    const { onChange } = renderForm({ value: 'true' });
    const input = screen.getByLabelText('Value') as HTMLInputElement;
    expect(input.value).toBe('true');
    fireEvent.input(input, { target: { value: 'Yes' } });
    expect(onChange).toHaveBeenCalledWith({ value: 'Yes' });
  });

  it('asks for no value with "is set"', () => {
    renderForm({ operator: 'exists' });
    expect(screen.queryByLabelText('Value')).toBeNull();
  });
});
