import { A, useParams } from '@solidjs/router';
import { createResource, createSignal, For, Show, type Component } from 'solid-js';
import type { WorkflowOverview, WorkflowOverviewRange } from 'manifest-shared';
import MascotAvatar from '../components/MascotAvatar.jsx';
import IncognitoIcon from '../components/IncognitoIcon.jsx';
import { getWorkflowOverview } from '../services/api/workflow.js';
import { agentPath } from '../services/routing.js';
import '../styles/privacy-overview.css';

export const RANGES: { value: WorkflowOverviewRange; label: string }[] = [
  { value: '24h', label: 'Today' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
];

const pct = (part: number, total: number) =>
  total ? `${Math.round((part / total) * 100)}%` : '0%';

export function formatMs(ms: number | null): string {
  if (ms === null) return 'n/a';
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function formatTime(iso: string, range: WorkflowOverviewRange): string {
  const d = new Date(iso);
  return range === '24h'
    ? d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Line chart of normal vs private requests. Plain SVG, scaled to its box. */
export const PrivacyChart: Component<{ data: WorkflowOverview }> = (props) => {
  const W = 600;
  const H = 160;
  const max = () => Math.max(1, ...props.data.series.map((s) => Math.max(s.normal, s.private)));
  const line = (key: 'normal' | 'private') => {
    const n = props.data.series.length;
    return props.data.series
      .map((s, i) => {
        const x = n > 1 ? (i / (n - 1)) * W : W / 2;
        const y = H - (s[key] / max()) * H;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };
  return (
    <div class="privacy-chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Normal and private requests over time"
      >
        <path class="privacy-chart__line privacy-chart__line--normal" d={line('normal')} />
        <path class="privacy-chart__line privacy-chart__line--private" d={line('private')} />
      </svg>
      <div class="privacy-chart__axis">
        <span>
          {formatTime(props.data.series[0]?.bucket ?? new Date().toISOString(), props.data.range)}
        </span>
        <span>
          {formatTime(
            props.data.series[props.data.series.length - 1]?.bucket ?? new Date().toISOString(),
            props.data.range,
          )}
        </span>
      </div>
      <div class="privacy-chart__legend">
        <span class="privacy-chart__key privacy-chart__key--normal">Normal</span>
        <span class="privacy-chart__key privacy-chart__key--private">Private</span>
      </div>
    </div>
  );
};

/** Overview: how many requests the privacy route caught, and why. Never shows message text. */
const PrivacyOverview: Component = () => {
  const params = useParams<{ agentName: string }>();
  const [range, setRange] = createSignal<WorkflowOverviewRange>('7d');
  const [data] = createResource(
    () => [params.agentName, range()] as const,
    // A failed load resolves to null, which shows the error banner.
    ([name, r]) => getWorkflowOverview(name, r).catch(() => null),
  );
  const workflowHref = () => agentPath(params.agentName, '/workflow');
  const maxQuestion = () => Math.max(1, ...(data()?.questions ?? []).map((q) => q.count));

  return (
    <div class="privacy-overview">
      <div class="po-segmented" role="tablist" aria-label="Period">
        <For each={RANGES}>
          {(r) => (
            <button
              type="button"
              role="tab"
              class="po-segmented__item"
              classList={{ 'po-segmented__item--active': range() === r.value }}
              aria-selected={range() === r.value}
              onClick={() => setRange(r.value)}
            >
              {r.label}
            </button>
          )}
        </For>
      </div>

      <Show when={data.state === 'ready' && data() === null}>
        <div class="po-banner" role="alert">
          The overview could not load. Check that the gateway is running, then reload the page.
        </div>
      </Show>

      <Show when={data()}>
        {(o) => (
          <Show
            when={o().totals.requests > 0}
            fallback={
              <div class="po-empty-state">
                <div class="po-empty-state__mascot">
                  <MascotAvatar />
                </div>
                <p class="po-empty-state__title">No requests yet</p>
                <p class="po-empty-state__text">
                  Requests appear here once the workflow is on and Private Mo sends traffic.
                </p>
                <A href={workflowHref()} class="btn btn--primary">
                  Open the workflow
                </A>
              </div>
            }
          >
            <div class="po-stat-grid">
              <div class="po-stat">
                <span class="po-stat__label">Requests</span>
                <span class="po-stat__value">{o().totals.requests.toLocaleString('en-US')}</span>
              </div>
              <div class="po-stat">
                <span class="po-stat__label">Sent private</span>
                <span class="po-stat__value po-stat__value--private">
                  {pct(o().totals.private, o().totals.requests)}
                </span>
                <span class="po-stat__hint">
                  {o().totals.private.toLocaleString('en-US')} requests
                </span>
              </div>
              <div class="po-stat">
                <span class="po-stat__label">Privacy check time</span>
                <span class="po-stat__value">{formatMs(o().totals.medianCheckMs)}</span>
                <span class="po-stat__hint">median</span>
              </div>
              <div class="po-stat">
                <span class="po-stat__label">Check failures</span>
                <span
                  class="po-stat__value"
                  classList={{ 'po-stat__value--danger': o().totals.checkFailures > 0 }}
                >
                  {o().totals.checkFailures.toLocaleString('en-US')}
                </span>
                <span class="po-stat__hint">timeouts and fallbacks</span>
              </div>
            </div>

            <div class="po-overview-row">
              <section class="po-card po-overview-card po-overview-card--wide">
                <h2 class="po-card-title">Requests over time</h2>
                <PrivacyChart data={o()} />
              </section>
              <section class="po-card po-overview-card">
                <h2 class="po-card-title">Why requests went private</h2>
                <Show
                  when={o().questions.length > 0}
                  fallback={<p class="po-empty-state__text">The workflow has no privacy check.</p>}
                >
                  <ul class="po-question-bars">
                    <For each={o().questions}>
                      {(q) => (
                        <li class="po-question-bars__row">
                          <span class="po-question-bars__label">{q.question}</span>
                          <span class="po-question-bars__track">
                            <span
                              class="po-question-bars__fill"
                              style={{ width: `${(q.count / maxQuestion()) * 100}%` }}
                            />
                          </span>
                          <span class="po-question-bars__count">{q.count}</span>
                        </li>
                      )}
                    </For>
                  </ul>
                </Show>
              </section>
            </div>

            <section class="po-card po-overview-card">
              <h2 class="po-card-title">Recent decisions</h2>
              <table class="po-decisions">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Route</th>
                    <th>Score</th>
                    <th>Reason</th>
                    <th>Model</th>
                    <th>Duration</th>
                  </tr>
                </thead>
                <tbody>
                  <For each={o().recent}>
                    {(d) => (
                      <tr class="po-decisions__row">
                        <td>
                          <A href={workflowHref()} class="po-decisions__link">
                            {new Date(d.created_at).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </A>
                        </td>
                        <td>
                          <Show
                            when={d.route === 'private'}
                            fallback={<span class="po-route-badge">Normal</span>}
                          >
                            <span class="po-route-badge po-route-badge--private">
                              <IncognitoIcon />
                              Private
                            </span>
                          </Show>
                        </td>
                        <td>
                          {d.score === null ? 'n/a' : d.score.toFixed(2)}
                          <Show when={d.threshold !== null && d.score !== null}>
                            <span class="po-decisions__muted"> / {d.threshold}</span>
                          </Show>
                        </td>
                        <td class="po-decisions__reason">
                          {d.failed ? `Check failed (${d.failed})` : (d.question ?? 'n/a')}
                        </td>
                        <td>{d.model ?? 'n/a'}</td>
                        <td>{formatMs(d.durationMs)}</td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </section>
          </Show>
        )}
      </Show>
    </div>
  );
};

export default PrivacyOverview;
