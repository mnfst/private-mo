import { useLocation } from '@solidjs/router';
import { type ParentComponent } from 'solid-js';
import { Title } from '@solidjs/meta';
import { NAV_ITEMS } from '../components/Sidebar.jsx';
import { HARNESS_LABEL } from '../services/primary-harness.js';

/** Section of the harness the location is in, by its sidebar label. Overview at the root. */
export function sectionLabel(pathname: string): string {
  const match = pathname.match(/^\/harnesses\/[^/]+(\/[^/]+)?/);
  const sub = match?.[1] ?? '/overview';
  return NAV_ITEMS.find((item) => item.sub === sub)?.label ?? 'Overview';
}

/**
 * AgentDetail: the page frame of the harness. The sidebar is the navigation, so
 * the frame only adds the page title; each section renders below it.
 */
const AgentDetail: ParentComponent = (props) => {
  const location = useLocation();
  const section = () => sectionLabel(location.pathname);

  return (
    <div class="container--lg">
      <Title>
        {section()} | {HARNESS_LABEL}
      </Title>
      <h1 class="page-title">{section()}</h1>
      {props.children}
    </div>
  );
};

export default AgentDetail;
