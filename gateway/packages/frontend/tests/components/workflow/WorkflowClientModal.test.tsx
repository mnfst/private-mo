import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import WorkflowClientModal from '../../../src/components/workflow/WorkflowClientModal';
import { privacy } from './fixtures';

vi.mock('../../../src/components/CodeBlock.jsx', () => ({
  default: (props: { code: string; language: string }) => (
    <pre data-language={props.language}>{props.code}</pre>
  ),
}));

function renderModal() {
  const onClose = vi.fn();
  const utils = render(() => <WorkflowClientModal definition={privacy()} onClose={onClose} />);
  return { ...utils, onClose };
}

describe('WorkflowClientModal', () => {
  it('is a labelled dialog with TypeScript pointing at this gateway', () => {
    const { container } = renderModal();
    expect(screen.getByRole('dialog', { name: 'Connect your app' })).toBeDefined();
    const code = container.querySelector('pre')!;
    expect(code.getAttribute('data-language')).toBe('typescript');
    expect(code.textContent).toContain(`baseURL: '${window.location.origin}/v1'`);
  });

  it('names the header the mark travels in', () => {
    const { container } = renderModal();
    expect(container.querySelector('.wf-client__note code')?.textContent).toBe(
      'x-manifest-metadata-private',
    );
  });

  it('closes with the close button, Done, Escape or a click on the backdrop', () => {
    const { container, onClose } = renderModal();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    const overlay = container.querySelector('.modal-overlay')!;
    fireEvent.keyDown(overlay, { key: 'Escape' });
    fireEvent.click(overlay);
    expect(onClose).toHaveBeenCalledTimes(4);
  });

  it('stays open on a click inside the card or another key', () => {
    const { container, onClose } = renderModal();
    fireEvent.click(screen.getByRole('dialog'));
    fireEvent.keyDown(container.querySelector('.modal-overlay')!, { key: 'Enter' });
    expect(onClose).not.toHaveBeenCalled();
  });
});
