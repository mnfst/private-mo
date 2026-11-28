import { useNavigate } from '@solidjs/router';
import { onMount, type Component } from 'solid-js';
import { harnessPath, resolvePrimaryHarness } from '../services/primary-harness.js';

/** `/` and the old cross-harness pages land on the harness Overview. */
const RootRedirect: Component = () => {
  const navigate = useNavigate();
  onMount(async () => {
    await resolvePrimaryHarness();
    navigate(harnessPath('/overview'), { replace: true });
  });
  return null;
};

export default RootRedirect;
