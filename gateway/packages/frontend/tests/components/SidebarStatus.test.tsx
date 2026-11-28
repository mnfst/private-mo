import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@solidjs/testing-library';

vi.mock('@solidjs/router', () => ({
  A: (props: any) => (
    <a href={props.href} class={props.class} aria-label={props['aria-label']}>
      {props.children}
    </a>
  ),
}));

const getWorkflow = vi.fn();
vi.mock('../../src/services/api/workflow.js', () => ({
  getWorkflow: (n: string) => getWorkflow(n),
}));
vi.mock('../../src/services/primary-harness.js', () => ({
  primaryHarness: () => 'private-mo',
  harnessPath: (sub: string) => `/harnesses/private-mo${sub}`,
}));

import SidebarStatus from '../../src/components/SidebarStatus';

describe('SidebarStatus', () => {
  beforeEach(() => getWorkflow.mockReset());

  it('shows the three checks and links to the Workflow page', async () => {
    getWorkflow.mockResolvedValue({ enabled: true, definition: { nodes: [] }, issues: [] });
    const { container } = render(() => <SidebarStatus />);
    await vi.waitFor(() =>
      expect(container.querySelectorAll('.sidebar-status__row')).toHaveLength(3),
    );
    expect(container.querySelector('a')?.getAttribute('href')).toBe(
      '/harnesses/private-mo/workflow',
    );
    expect(container.querySelectorAll('.sidebar-status__dot--ok')).toHaveLength(1);
    expect(container.textContent).toContain('Workflow on');
    expect(getWorkflow).toHaveBeenCalledWith('private-mo');
  });

  it('reads a failed lookup as nothing ready', async () => {
    // A failed request: the component's catch turns it into "no workflow".
    getWorkflow.mockReturnValue({
      catch: (onError: (e: Error) => unknown) => Promise.resolve(onError(new Error('down'))),
    });
    const { container } = render(() => <SidebarStatus />);
    await vi.waitFor(() =>
      expect(container.querySelectorAll('.sidebar-status__row')).toHaveLength(3),
    );
    expect(container.querySelectorAll('.sidebar-status__dot--ok')).toHaveLength(0);
  });
});
