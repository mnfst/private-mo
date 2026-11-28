import type {
  WorkflowClassifierNode,
  WorkflowDecision,
  WorkflowOverview,
  WorkflowOverviewRange,
  WorkflowRunRecord,
  WorkflowTraceStep,
} from 'manifest-shared';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
export const RECENT_DECISIONS = 50;

/** Window length and bucket size of each Overview range. */
export const RANGE_WINDOWS: Record<WorkflowOverviewRange, { span: number; bucket: number }> = {
  '24h': { span: DAY, bucket: HOUR },
  '7d': { span: 7 * DAY, bucket: DAY },
  '30d': { span: 30 * DAY, bucket: DAY },
};

/** Start of the Overview window. */
export function rangeStart(range: WorkflowOverviewRange, now: Date): Date {
  return new Date(now.getTime() - RANGE_WINDOWS[range].span);
}

function classifierStep(steps: WorkflowTraceStep[]): WorkflowTraceStep | undefined {
  return steps.find((s) => s.type === 'classifier');
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Index of the question with the highest score, from the check's "0.120, 0.840" list. */
function topQuestionIndex(scores: unknown): number | null {
  if (typeof scores !== 'string' || scores === '') return null;
  const values = scores.split(',').map((v) => Number(v.trim()));
  let best = -1;
  values.forEach((v, i) => {
    if (Number.isFinite(v) && (best === -1 || v > values[best])) best = i;
  });
  return best === -1 ? null : best;
}

/** Read one run: private or not, and why. */
export function toDecision(
  run: WorkflowRunRecord,
  questions: readonly string[],
): WorkflowDecision {
  const check = classifierStep(run.result.steps);
  const detail = check?.detail ?? {};
  const isPrivate = check?.output === 'yes';
  const score = typeof detail.score === 'number' ? detail.score : null;
  const failed = typeof detail.failed === 'string' ? detail.failed : null;
  let question: string | null = null;
  if (isPrivate && failed === null) {
    const index = questions.length === 1 ? 0 : topQuestionIndex(detail.scores);
    question = index === null ? null : (questions[index] ?? null);
  }
  return {
    id: run.id,
    created_at: run.created_at,
    request_id: run.request_id,
    route: isPrivate ? 'private' : 'normal',
    score,
    threshold: typeof detail.threshold === 'number' ? detail.threshold : null,
    question,
    model: run.result.route?.model ?? null,
    durationMs: run.result.durationMs,
    failed,
  };
}

/**
 * The Overview: requests, the share sent private and why, from the stored
 * workflow runs. `runs` must be newest first and inside the range.
 */
export function buildOverview(
  runs: WorkflowRunRecord[],
  range: WorkflowOverviewRange,
  classifier: WorkflowClassifierNode | null,
  now: Date,
): WorkflowOverview {
  const questions = classifier?.questions ?? [];
  const decisions = runs.map((run) => toDecision(run, questions));

  const { bucket } = RANGE_WINDOWS[range];
  const first = Math.floor(rangeStart(range, now).getTime() / bucket) * bucket;
  const last = Math.floor(now.getTime() / bucket) * bucket;
  const series: WorkflowOverview['series'] = [];
  const index = new Map<number, number>();
  for (let t = first; t <= last; t += bucket) {
    index.set(t, series.length);
    series.push({ bucket: new Date(t).toISOString(), normal: 0, private: 0 });
  }
  for (const d of decisions) {
    const at = Math.floor(new Date(d.created_at).getTime() / bucket) * bucket;
    const slot = index.get(at);
    if (slot !== undefined) series[slot][d.route] += 1;
  }

  const counts = new Map<string, number>();
  for (const d of decisions) {
    if (d.question) counts.set(d.question, (counts.get(d.question) ?? 0) + 1);
  }

  const checkTimes = runs
    .map((run) => classifierStep(run.result.steps)?.durationMs)
    .filter((ms): ms is number => typeof ms === 'number');

  return {
    range,
    totals: {
      requests: decisions.length,
      private: decisions.filter((d) => d.route === 'private').length,
      medianCheckMs: median(checkTimes),
      checkFailures: decisions.filter((d) => d.failed !== null).length,
    },
    series,
    questions: questions.map((question) => ({ question, count: counts.get(question) ?? 0 })),
    recent: decisions.slice(0, RECENT_DECISIONS),
  };
}
