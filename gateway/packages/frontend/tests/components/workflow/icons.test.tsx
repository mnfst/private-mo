import { describe, it, expect } from 'vitest';
import { render } from '@solidjs/testing-library';
import type { Component } from 'solid-js';
import * as icons from '../../../src/components/workflow/icons';

const all = Object.entries(icons) as [string, Component<{ size?: number }>][];

describe('workflow icons', () => {
  it.each(all)('%s draws a decorative 16px stroke icon by default', (_name, Icon) => {
    const { container } = render(() => <Icon />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('width')).toBe('16');
    expect(svg.getAttribute('height')).toBe('16');
    expect(svg.getAttribute('stroke')).toBe('currentColor');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.children.length).toBeGreaterThan(0);
  });

  it('draws at the requested size', () => {
    const { container } = render(() => <icons.IconPlus size={22} />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('width')).toBe('22');
    expect(svg.getAttribute('height')).toBe('22');
  });
});
