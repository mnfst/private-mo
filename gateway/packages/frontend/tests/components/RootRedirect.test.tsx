import { describe, it, expect, vi } from 'vitest';
import { render } from '@solidjs/testing-library';

const navigate = vi.fn();
vi.mock('@solidjs/router', () => ({ useNavigate: () => navigate }));
vi.mock('../../src/services/primary-harness.js', () => ({
  resolvePrimaryHarness: vi.fn().mockResolvedValue('private-mo'),
  harnessPath: (sub: string) => `/harnesses/private-mo${sub}`,
}));

import RootRedirect from '../../src/components/RootRedirect';

describe('RootRedirect', () => {
  it('lands on the harness Overview once the harness is resolved', async () => {
    const { container } = render(() => <RootRedirect />);
    expect(container.innerHTML).toBe('');
    await vi.waitFor(() =>
      expect(navigate).toHaveBeenCalledWith('/harnesses/private-mo/overview', { replace: true }),
    );
  });
});
