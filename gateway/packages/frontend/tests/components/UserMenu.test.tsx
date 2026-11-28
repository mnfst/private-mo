import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render } from '@solidjs/testing-library';

vi.mock('@solidjs/router', () => ({
  A: (props: any) => (
    <a href={props.href} class={props.class} onClick={props.onClick}>
      {props.children}
    </a>
  ),
}));

let mockUser: { name?: string; email?: string } | undefined = {
  name: 'Alice',
  email: 'alice@test.com',
};
const signOut = vi.fn().mockResolvedValue(undefined);
vi.mock('../../src/services/auth-client.js', () => ({
  authClient: {
    useSession: () => () => ({ data: mockUser ? { user: mockUser } : null }),
    signOut: () => signOut(),
  },
}));

import UserMenu from '../../src/components/UserMenu';

describe('UserMenu', () => {
  beforeEach(() => {
    mockUser = { name: 'Alice', email: 'alice@test.com' };
    signOut.mockClear();
  });

  it('shows the initial, name and email', () => {
    const { container } = render(() => <UserMenu />);
    expect(container.querySelector('.user-menu__avatar')?.textContent).toBe('A');
    expect(container.querySelector('.user-menu__name')?.textContent).toBe('Alice');
    expect(container.querySelector('.user-menu__email')?.textContent).toBe('alice@test.com');
  });

  it('falls back to "User" without a session', () => {
    mockUser = undefined;
    const { container } = render(() => <UserMenu />);
    expect(container.querySelector('.user-menu__name')?.textContent).toBe('User');
    expect(container.querySelector('.user-menu__email')?.textContent).toBe('');
  });

  it('opens, links to the account and closes on a click elsewhere', () => {
    const { container, getByText } = render(() => <UserMenu />);
    const trigger = container.querySelector('.user-menu__trigger')!;
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(getByText('Account preferences').getAttribute('href')).toBe('/account');
    fireEvent.click(document.body);
    expect(container.querySelector('.user-menu__dropdown')).toBeNull();
  });

  it('closes after picking the account link and toggles from the trigger', () => {
    const { container, getByText } = render(() => <UserMenu />);
    const trigger = container.querySelector('.user-menu__trigger')!;
    fireEvent.click(trigger);
    fireEvent.click(getByText('Account preferences'));
    expect(container.querySelector('.user-menu__dropdown')).toBeNull();
    fireEvent.click(trigger);
    fireEvent.click(trigger);
    expect(container.querySelector('.user-menu__dropdown')).toBeNull();
  });

  it('logs out and goes to the login page', async () => {
    const replace = vi.fn();
    vi.stubGlobal('location', { ...window.location, replace });
    const { container, getByText } = render(() => <UserMenu />);
    fireEvent.click(container.querySelector('.user-menu__trigger')!);
    fireEvent.click(getByText('Log out'));
    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith('/login'));
    expect(signOut).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
