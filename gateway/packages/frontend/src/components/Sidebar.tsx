import { A, useLocation } from '@solidjs/router';
import { For, type Component } from 'solid-js';
import { harnessPath } from '../services/primary-harness.js';
import NavIcon, { type NavIconName } from './NavIcon.jsx';
import NotificationBell from './NotificationBell.jsx';
import UserMenu from './UserMenu.jsx';
import SidebarStatus from './SidebarStatus.jsx';

interface SidebarProps {
  mobileOpen?: boolean;
  onNavigate?: () => void;
}

interface NavItem {
  label: string;
  icon: NavIconName;
  /** Sub-path of the harness. */
  sub: string;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', icon: 'overview', sub: '/overview' },
  { label: 'Routing', icon: 'routing', sub: '/routing' },
  { label: 'Workflow', icon: 'workflow', sub: '/workflow' },
  { label: 'Providers', icon: 'providers', sub: '/providers' },
  { label: 'Settings', icon: 'settings', sub: '/settings' },
];

/** True when the location is inside the given harness section. The harness root is Overview. */
export function isSectionActive(pathname: string, sub: string, root: string): boolean {
  if (sub === '/overview' && (pathname === root || pathname === `${root}/`)) return true;
  const target = `${root}${sub}`;
  return pathname === target || pathname.startsWith(`${target}/`);
}

/** The floating sidebar: logo, the harness sections, status and the user. */
const Sidebar: Component<SidebarProps> = (props) => {
  const location = useLocation();
  const active = (sub: string) => isSectionActive(location.pathname, sub, harnessPath(''));

  return (
    <nav
      id="agent-navigation"
      class="sidebar"
      classList={{ 'sidebar--mobile-open': props.mobileOpen === true }}
      aria-label="Navigation"
    >
      <A href={harnessPath('/overview')} class="sidebar__logo" onClick={() => props.onNavigate?.()}>
        <img
          src="/logotype-white.svg?v=alan"
          alt="Alan"
          class="sidebar__logo-img sidebar__logo-img--light"
        />
        <img
          src="/logotype-dark.svg?v=alan"
          alt=""
          class="sidebar__logo-img sidebar__logo-img--dark"
        />
      </A>

      <div class="sidebar__nav">
        <For each={NAV_ITEMS}>
          {(item) => (
            <A
              href={harnessPath(item.sub)}
              class="sidebar__link"
              classList={{ active: active(item.sub) }}
              aria-current={active(item.sub) ? 'page' : undefined}
              onClick={() => props.onNavigate?.()}
            >
              <NavIcon name={item.icon} />
              {item.label}
            </A>
          )}
        </For>
      </div>

      <div class="sidebar__spacer" />

      <SidebarStatus />

      <div class="sidebar__footer">
        <UserMenu />
        <NotificationBell />
      </div>
    </nav>
  );
};

export default Sidebar;
