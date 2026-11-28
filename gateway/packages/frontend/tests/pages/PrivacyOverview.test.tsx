import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render } from '@solidjs/testing-library';

vi.mock('@solidjs/router', () => ({
  useParams: () => ({ agentName: 'private-mo' }),
  A: (props: any) => (
    <a href={props.href} class={props.class}>
      {props.children}
    </a>
  ),
}));

const getWorkflowOverview = vi.fn();
vi.mock('../../src/services/api/workflow.js', () => ({
  getWorkflowOverview: (...a: unknown[]) => getWorkflowOverview(...a),
}));

import PrivacyOverview, {
  formatMs,
  formatTime,
  PrivacyChart,
} from '../../src/pages/PrivacyOverview';

const decision = (over: Record<string, unknown> = {}) => ({
  id: 'd1',
  created_at: '2026-11-28T10:00:00.000Z',
  request_id: 'r1',
  route: 'private',
  score: 0.81,
  threshold: 0.13,
  question: 'Is it about health?',
  model: 'qwen',
  durationMs: 2400,
  failed: null,
  ...over,
});

const overview = (over: Record<string, unknown> = {}) => ({
  range: '7d',
  totals: { requests: 4, private: 2, medianCheckMs: 170, checkFailures: 1 },
  series: [
    { bucket: '2026-11-27T00:00:00.000Z', normal: 1, private: 0 },
    { bucket: '2026-11-28T00:00:00.000Z', normal: 1, private: 2 },
  ],
  questions: [
    { question: 'Is it about health?', count: 2 },
    { question: 'Is it about harm?', count: 0 },
  ],
  recent: [
    decision(),
    decision({ id: 'd2', route: 'normal', score: 0.02, question: null }),
    decision({ id: 'd3', score: null, failed: 'timeout', question: null, model: null }),
  ],
  ...over,
});

describe('formatters', () => {
  it('formats durations', () => {
    expect(formatMs(null)).toBe('n/a');
    expect(formatMs(170.4)).toBe('170 ms');
    expect(formatMs(2400)).toBe('2.4 s');
  });
  it('shows hours for today and dates otherwise', () => {
    expect(formatTime('2026-11-28T10:00:00.000Z', '24h')).toMatch(/\d{2}:\d{2}/);
    expect(formatTime('2026-11-28T10:00:00.000Z', '7d')).toMatch(/Nov 28/);
  });
});

describe('PrivacyChart', () => {
  it('draws one line per route', () => {
    const { container } = render(() => <PrivacyChart data={overview() as never} />);
    expect(container.querySelectorAll('path')).toHaveLength(2);
    expect(container.querySelector('.privacy-chart__line--private')?.getAttribute('d')).toMatch(
      /^M0\.0,/,
    );
  });
  it('copes with a single bucket and with none', () => {
    const one = overview({
      series: [{ bucket: '2026-11-28T00:00:00.000Z', normal: 0, private: 0 }],
    });
    const { container } = render(() => <PrivacyChart data={one as never} />);
    expect(container.querySelector('path')?.getAttribute('d')).toMatch(/^M300\.0,/);
    const none = render(() => <PrivacyChart data={overview({ series: [] }) as never} />);
    expect(none.container.querySelectorAll('.privacy-chart__axis span')).toHaveLength(2);
  });
});

describe('PrivacyOverview', () => {
  beforeEach(() => getWorkflowOverview.mockReset());

  it('shows the figures, the reasons and the recent decisions', async () => {
    getWorkflowOverview.mockResolvedValue(overview());
    const { container, findByText } = render(() => <PrivacyOverview />);
    await findByText('Recent decisions');
    expect(getWorkflowOverview).toHaveBeenCalledWith('private-mo', '7d');
    const values = [...container.querySelectorAll('.po-stat__value')].map((v) => v.textContent);
    expect(values).toEqual(['4', '50%', '170 ms', '1']);
    expect(container.querySelector('.po-stat__value--danger')).not.toBeNull();
    expect(container.querySelectorAll('.po-question-bars__row')).toHaveLength(2);
    const rows = container.querySelectorAll('.po-decisions__row');
    expect(rows).toHaveLength(3);
    expect(rows[0].querySelector('.po-route-badge--private')).not.toBeNull();
    expect(rows[1].textContent).toContain('Normal');
    expect(rows[2].textContent).toContain('Check failed (timeout)');
    expect(rows[0].querySelector('a')?.getAttribute('href')).toBe('/harnesses/private-mo/workflow');
  });

  it('switches period', async () => {
    getWorkflowOverview.mockResolvedValue(overview());
    const { getByText, findByText } = render(() => <PrivacyOverview />);
    await findByText('Recent decisions');
    fireEvent.click(getByText('30 days'));
    await vi.waitFor(() =>
      expect(getWorkflowOverview).toHaveBeenLastCalledWith('private-mo', '30d'),
    );
    expect(getByText('30 days').getAttribute('aria-selected')).toBe('true');
  });

  it('says when the workflow has no privacy check and when nothing failed', async () => {
    getWorkflowOverview.mockResolvedValue(
      overview({
        questions: [],
        totals: { requests: 1, private: 0, medianCheckMs: null, checkFailures: 0 },
      }),
    );
    const { container, findByText } = render(() => <PrivacyOverview />);
    await findByText('The workflow has no privacy check.');
    expect(container.querySelector('.po-stat__value--danger')).toBeNull();
    expect([...container.querySelectorAll('.po-stat__value')].map((v) => v.textContent)).toEqual([
      '1',
      '0%',
      'n/a',
      '0',
    ]);
  });

  it('shows Mo and a link to the workflow before any request', async () => {
    getWorkflowOverview.mockResolvedValue(
      overview({
        totals: { requests: 0, private: 0, medianCheckMs: null, checkFailures: 0 },
        recent: [],
      }),
    );
    const { container, findByText } = render(() => <PrivacyOverview />);
    await findByText('No requests yet');
    expect(container.querySelector('img.mascot-avatar')?.getAttribute('alt')).toBe('Mo');
    expect(container.querySelector('a.btn')?.getAttribute('href')).toBe(
      '/harnesses/private-mo/workflow',
    );
  });

  it('explains a failed load', async () => {
    getWorkflowOverview.mockReturnValue({
      catch: (onError: (e: Error) => unknown) => Promise.resolve(onError(new Error('down'))),
    });
    const { findByRole } = render(() => <PrivacyOverview />);
    expect((await findByRole('alert')).textContent).toContain('could not load');
  });
});
