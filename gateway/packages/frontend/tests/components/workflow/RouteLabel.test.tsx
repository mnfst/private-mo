import { describe, it, expect } from 'vitest';
import { render } from '@solidjs/testing-library';
import type { ModelRoute } from 'manifest-shared';
import { routeIcon } from '../../../src/components/workflow/RouteLabel';
import { customProvider, ROUTE } from './fixtures';

const customRoute = (id: string, model = `custom:${id}/my-model`): ModelRoute => ({
  provider: `custom:${id}`,
  authType: 'api_key',
  model,
});

/** The neutral "model" icon is the only stroke-drawn one. */
const neutralIcon = (container: HTMLElement) =>
  container.querySelector('svg[stroke="currentColor"]');

describe('routeIcon', () => {
  it('shows the neutral model icon when no model is chosen', () => {
    const { container } = render(() => routeIcon(null, []));
    expect(neutralIcon(container)?.getAttribute('width')).toBe('20');
  });

  it("shows a known provider's logo", () => {
    const { container } = render(() => routeIcon(ROUTE, [], 18));
    expect(container.firstElementChild).not.toBeNull();
    expect(neutralIcon(container)).toBeNull();
  });

  it('falls back to the neutral icon for an unknown provider', () => {
    const route: ModelRoute = { ...ROUTE, provider: 'no-such-provider' };
    const { container } = render(() => routeIcon(route, []));
    expect(neutralIcon(container)).not.toBeNull();
  });

  it('shows the logo a custom provider is recognised by', () => {
    const providers = [
      customProvider({ id: 'p1', name: 'Acme', base_url: 'https://api.cerebras.ai/v1' }),
    ];
    const { container } = render(() => routeIcon(customRoute('p1'), providers));
    expect(container.querySelector('.wf-route-letter')).toBeNull();
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/icons/cerebras.svg');
  });

  it('shows the first letter of an unrecognised custom provider', () => {
    const providers = [customProvider({ id: 'p1', name: 'zebra', base_url: 'https://z.example' })];
    const { container } = render(() => routeIcon(customRoute('p1'), providers, 20));
    const letter = container.querySelector('.wf-route-letter') as HTMLElement;
    expect(letter.textContent).toBe('Z');
    expect(letter.style.width).toBe('20px');
    expect(letter.style.fontSize).toBe('11px');
  });

  it('shows "C" when the custom provider no longer exists', () => {
    const { container } = render(() => routeIcon(customRoute('gone'), []));
    expect(container.querySelector('.wf-route-letter')?.textContent).toBe('C');
  });
});
