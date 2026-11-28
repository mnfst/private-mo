import { A } from '@solidjs/router';
import { createEffect, createSignal, onCleanup, Show, type Component } from 'solid-js';
import { authClient } from '../services/auth-client.js';

/** Sidebar footer: the signed-in user, account link and log out. Opens upward. */
const UserMenu: Component = () => {
  const [open, setOpen] = createSignal(false);
  const session = authClient.useSession();
  const user = () => session()?.data?.user;
  const name = () => user()?.name ?? 'User';

  const handleLogout = async () => {
    await authClient.signOut();
    window.location.replace('/login');
  };

  const onDocClick = (e: MouseEvent) => {
    if (!(e.target as HTMLElement).closest('.user-menu')) setOpen(false);
  };
  createEffect(() => {
    if (!open()) return;
    document.addEventListener('click', onDocClick);
    onCleanup(() => document.removeEventListener('click', onDocClick));
  });

  return (
    <div class="user-menu">
      <button
        type="button"
        class="user-menu__trigger"
        aria-haspopup="menu"
        aria-expanded={open()}
        onClick={() => setOpen(!open())}
      >
        <span class="user-menu__avatar" aria-hidden="true">
          {name().charAt(0).toUpperCase()}
        </span>
        <span class="user-menu__identity">
          <span class="user-menu__name">{name()}</span>
          <span class="user-menu__email">{user()?.email ?? ''}</span>
        </span>
      </button>
      <Show when={open()}>
        <div class="user-menu__dropdown" role="menu">
          <A href="/account" class="user-menu__item" role="menuitem" onClick={() => setOpen(false)}>
            Account preferences
          </A>
          <button
            type="button"
            class="user-menu__item user-menu__item--danger"
            role="menuitem"
            onClick={handleLogout}
          >
            Log out
          </button>
        </div>
      </Show>
    </div>
  );
};

export default UserMenu;
