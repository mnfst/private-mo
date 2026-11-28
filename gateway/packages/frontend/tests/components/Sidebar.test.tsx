import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render } from '@solidjs/testing-library';

let mockPathname = '/harnesses/private-mo/overview';

vi.mock('@solidjs/router', () => ({
  A: (props: any) => (
    <a
      href={props.href}
      class={[
        props.class,
        ...Object.entries(props.classList ?? {})
          .filter(([, v]) => v)
          .map(([k]) => k),
      ]
        .filter(Boolean)
        .join(' ')}
      aria-current={props['aria-current']}
      onClick={props.onClick}
    >
      {props.children}
    </a>
  ),
  useLocation: () => ({
    get pathname() {
      return mockPathname;
    },
  }),
}));

vi.mock('../../src/services/primary-harness.js', () => ({
  harnessPath: (sub: string) => `/harnesses/private-mo${sub}`,
}));
vi.mock('../../src/components/NotificationBell.jsx', () => ({
  default: () => <div data-testid="bell" />,
}));
vi.mock('../../src/components/UserMenu.jsx', () => ({
  default: () => <div data-testid="user-menu" />,
}));
vi.mock('../../src/components/SidebarStatus.jsx', () => ({
  default: () => <div data-testid="status" />,
}));

import Sidebar, { NAV_ITEMS, isSectionActive } from '../../src/components/Sidebar';

describe('isSectionActive', () => {
  const root = '/harnesses/private-mo';
  it('treats the harness root as Overview', () => {
    expect(isSectionActive(root, '/overview', root)).toBe(true);
    expect(isSectionActive(`${root}/`, '/overview', root)).toBe(true);
    expect(isSectionActive(root, '/routing', root)).toBe(false);
  });
  it('matches a section and its sub-pages only', () => {
    expect(isSectionActive(`${root}/settings`, '/settings', root)).toBe(true);
    expect(isSectionActive(`${root}/settings/keys`, '/settings', root)).toBe(true);
    expect(isSectionActive(`${root}/settingsx`, '/settings', root)).toBe(false);
  });
});

describe('Sidebar', () => {
  beforeEach(() => {
    mockPathname = '/harnesses/private-mo/overview';
  });

  it('shows the Alan logo for light and dark themes', () => {
    const { container } = render(() => <Sidebar />);
    const imgs = container.querySelectorAll('.sidebar__logo img');
    expect(imgs).toHaveLength(2);
    expect(imgs[0].getAttribute('alt')).toBe('Alan');
  });

  it('lists the five harness sections in order, with icons', () => {
    const { container } = render(() => <Sidebar />);
    const links = [...container.querySelectorAll('.sidebar__nav a')];
    expect(links.map((a) => a.textContent)).toEqual(NAV_ITEMS.map((i) => i.label));
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/harnesses/private-mo/overview',
      '/harnesses/private-mo/routing',
      '/harnesses/private-mo/workflow',
      '/harnesses/private-mo/providers',
      '/harnesses/private-mo/settings',
    ]);
    expect(container.querySelectorAll('.sidebar__nav svg.nav-icon')).toHaveLength(5);
  });

  it('marks the current section', () => {
    mockPathname = '/harnesses/private-mo/workflow';
    const { container } = render(() => <Sidebar />);
    const active = container.querySelector('a.active');
    expect(active?.textContent).toBe('Workflow');
    expect(active?.getAttribute('aria-current')).toBe('page');
  });

  it('has no harness list, integrations, playground or custom development entry', () => {
    const { container } = render(() => <Sidebar />);
    const text = container.textContent ?? '';
    for (const gone of [
      'Harnesses',
      'Requests',
      'MCP server',
      'Playground',
      'Custom development',
    ]) {
      expect(text).not.toContain(gone);
    }
  });

  it('puts the status, user menu and bell at the bottom', () => {
    const { getByTestId } = render(() => <Sidebar />);
    expect(getByTestId('status')).toBeTruthy();
    expect(getByTestId('user-menu')).toBeTruthy();
    expect(getByTestId('bell')).toBeTruthy();
  });

  it('reports navigation so the mobile drawer can close', () => {
    const onNavigate = vi.fn();
    const { container } = render(() => <Sidebar onNavigate={onNavigate} mobileOpen />);
    expect(container.querySelector('.sidebar--mobile-open')).not.toBeNull();
    fireEvent.click(container.querySelector('.sidebar__nav a')!);
    fireEvent.click(container.querySelector('.sidebar__logo')!);
    expect(onNavigate).toHaveBeenCalledTimes(2);
  });

  it('works without a navigation callback', () => {
    const { container } = render(() => <Sidebar />);
    fireEvent.click(container.querySelector('.sidebar__nav a')!);
    fireEvent.click(container.querySelector('.sidebar__logo')!);
    expect(container.querySelector('.sidebar--mobile-open')).toBeNull();
  });
});
