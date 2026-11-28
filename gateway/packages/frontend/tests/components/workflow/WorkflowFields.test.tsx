import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import type { ModelRoute } from 'manifest-shared';
import { Field, ModelButton, Segmented } from '../../../src/components/workflow/WorkflowFields';
import { availableModel, ROUTE } from './fixtures';

describe('Field', () => {
  it('labels its control and shows the hint', () => {
    render(() => (
      <Field label="Name" for="f-name" hint="Shown on the canvas.">
        <input id="f-name" />
      </Field>
    ));
    expect(screen.getByLabelText('Name').id).toBe('f-name');
    expect(screen.getByText('Shown on the canvas.')).toBeDefined();
  });

  it('shows no hint line when there is none', () => {
    const { container } = render(() => <Field label="Name">x</Field>);
    expect(container.querySelector('.wf-field__hint')).toBeNull();
  });
});

describe('Segmented', () => {
  const options = [
    { value: 'a', label: 'Alpha' },
    { value: 'b', label: 'Beta' },
  ];

  it('checks the current option and reports the clicked one', () => {
    const onChange = vi.fn();
    render(() => <Segmented label="Pick" value="a" options={options} onChange={onChange} />);
    expect(screen.getByRole('radiogroup', { name: 'Pick' })).toBeDefined();
    const [alpha, beta] = screen.getAllByRole('radio');
    expect(alpha.getAttribute('aria-checked')).toBe('true');
    expect(alpha.classList.contains('wf-segmented__option--active')).toBe(true);
    expect(beta.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(beta);
    expect(onChange).toHaveBeenCalledWith('b');
  });
});

describe('ModelButton', () => {
  function renderButton(route: ModelRoute | null) {
    const onClick = vi.fn();
    render(() => (
      <ModelButton
        route={route}
        models={[availableModel()]}
        customProviders={[]}
        onClick={onClick}
      />
    ));
    return { onClick, button: screen.getByRole('button') };
  }

  it('invites to choose a model when there is none', () => {
    const { button, onClick } = renderButton(null);
    expect(button.classList.contains('wf-model-button--empty')).toBe(true);
    expect(button.textContent).toContain('Choose a model');
    expect(button.textContent).toContain('Choose');
    expect(button.querySelector('.wf-model-button__meta')).toBeNull();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('shows the chosen model, how it is paid for, and offers to change it', () => {
    const { button } = renderButton({ ...ROUTE, authType: 'subscription' });
    expect(button.classList.contains('wf-model-button--empty')).toBe(false);
    expect(button.querySelector('.wf-model-button__name')?.textContent).toBe('GPT-5');
    expect(button.querySelector('.wf-model-button__meta')?.textContent).toBe('Subscription');
    expect(button.querySelector('.wf-model-button__action')?.textContent).toBe('Change');
  });
});
