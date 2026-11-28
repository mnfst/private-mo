import type { WorkflowClassifierNode, WorkflowRunRecord, WorkflowTraceStep } from 'manifest-shared';
import { buildOverview, rangeStart, RECENT_DECISIONS, toDecision } from './workflow-overview';

const QUESTIONS = ['Is it about health?', 'Is it about feelings?', 'Is it about harm?'];
const classifier = { type: 'classifier', questions: QUESTIONS } as unknown as WorkflowClassifierNode;
const NOW = new Date('2026-11-28T12:30:00.000Z');

function check(detail: Record<string, unknown>, output: string | null, durationMs = 40): WorkflowTraceStep {
  return { nodeId: 'check', type: 'classifier', label: 'Privacy', output, durationMs, detail } as WorkflowTraceStep;
}

function run(
  id: string,
  createdAt: string,
  steps: WorkflowTraceStep[],
  model: string | null = 'qwen',
): WorkflowRunRecord {
  return {
    id,
    created_at: createdAt,
    request_id: `req-${id}`,
    result: {
      steps,
      inferenceNodeId: 'x',
      route: model ? { provider: 'ollama', authType: 'local', model } : null,
      metadata: {},
      durationMs: 120,
      error: null,
    },
  } as WorkflowRunRecord;
}

const privateRun = run('p', '2026-11-28T11:10:00.000Z', [
  check({ threshold: 0.13, score: 0.8, verdict: 'yes', failed: null, scores: '0.050, 0.800, 0.100' }, 'yes', 60),
]);
const normalRun = run('n', '2026-11-28T09:05:00.000Z', [
  check({ threshold: 0.13, score: 0.02, verdict: 'no', failed: null, scores: '0.020, 0.010, 0.000' }, 'no', 20),
]);
const failedRun = run('f', '2026-11-28T08:00:00.000Z', [
  check({ threshold: 0.13, score: null, verdict: 'yes', failed: 'timeout' }, 'yes', 3000),
]);
const noCheckRun = run('c', '2026-11-28T07:00:00.000Z', [], null);

describe('rangeStart', () => {
  it('goes back the length of the range', () => {
    expect(rangeStart('24h', NOW).toISOString()).toBe('2026-11-27T12:30:00.000Z');
    expect(rangeStart('7d', NOW).toISOString()).toBe('2026-11-21T12:30:00.000Z');
    expect(rangeStart('30d', NOW).toISOString()).toBe('2026-10-29T12:30:00.000Z');
  });
});

describe('toDecision', () => {
  it('reads a private turn and the question that tripped it', () => {
    expect(toDecision(privateRun, QUESTIONS)).toEqual({
      id: 'p',
      created_at: '2026-11-28T11:10:00.000Z',
      request_id: 'req-p',
      route: 'private',
      score: 0.8,
      threshold: 0.13,
      question: 'Is it about feelings?',
      model: 'qwen',
      durationMs: 120,
      failed: null,
    });
  });

  it('keeps no question for a normal turn, a failed check or a run without a check', () => {
    expect(toDecision(normalRun, QUESTIONS)).toMatchObject({ route: 'normal', question: null, score: 0.02 });
    expect(toDecision(failedRun, QUESTIONS)).toMatchObject({ route: 'private', question: null, failed: 'timeout', score: null });
    expect(toDecision(noCheckRun, QUESTIONS)).toMatchObject({ route: 'normal', score: null, threshold: null, model: null });
  });

  it('uses the only question when the check has one', () => {
    const single = run('s', NOW.toISOString(), [check({ score: 0.5, verdict: 'yes', failed: null }, 'yes')]);
    expect(toDecision(single, ['Only?']).question).toBe('Only?');
  });

  it('finds no question in missing or unreadable scores', () => {
    const blank = run('b', NOW.toISOString(), [check({ score: 0.5, failed: null, scores: '' }, 'yes')]);
    const junk = run('j', NOW.toISOString(), [check({ score: 0.5, failed: null, scores: 'x, y' }, 'yes')]);
    const missing = run('m', NOW.toISOString(), [check({ score: 0.5, failed: null }, 'yes')]);
    const beyond = run('o', NOW.toISOString(), [check({ score: 0.5, failed: null, scores: '0.1, 0.2, 0.3, 0.9' }, 'yes')]);
    expect(toDecision(blank, QUESTIONS).question).toBeNull();
    expect(toDecision(junk, QUESTIONS).question).toBeNull();
    expect(toDecision(missing, QUESTIONS).question).toBeNull();
    expect(toDecision(beyond, QUESTIONS).question).toBeNull();
  });
});

describe('buildOverview', () => {
  const runs = [privateRun, normalRun, failedRun, noCheckRun];

  it('counts requests, private share, check time and failures', () => {
    const o = buildOverview(runs, '24h', classifier, NOW);
    expect(o.totals).toEqual({ requests: 4, private: 2, medianCheckMs: 60, checkFailures: 1 });
  });

  it('buckets the last 24 hours by hour, oldest first', () => {
    const o = buildOverview(runs, '24h', classifier, NOW);
    expect(o.series).toHaveLength(25);
    expect(o.series[0].bucket).toBe('2026-11-27T12:00:00.000Z');
    const at = (iso: string) => o.series.find((s) => s.bucket === iso)!;
    expect(at('2026-11-28T11:00:00.000Z')).toEqual({ bucket: '2026-11-28T11:00:00.000Z', normal: 0, private: 1 });
    expect(at('2026-11-28T09:00:00.000Z').normal).toBe(1);
  });

  it('buckets longer ranges by day and drops runs outside the window', () => {
    const old = run('old', '2026-01-01T00:00:00.000Z', []);
    const o = buildOverview([...runs, old], '7d', classifier, NOW);
    expect(o.series).toHaveLength(8);
    expect(o.series.reduce((n, s) => n + s.normal + s.private, 0)).toBe(4);
    expect(buildOverview(runs, '30d', classifier, NOW).series).toHaveLength(31);
  });

  it('counts each question, zero included', () => {
    const o = buildOverview(runs, '7d', classifier, NOW);
    expect(o.questions).toEqual([
      { question: 'Is it about health?', count: 0 },
      { question: 'Is it about feelings?', count: 1 },
      { question: 'Is it about harm?', count: 0 },
    ]);
  });

  it('reports an even median and no median without checks', () => {
    expect(buildOverview([privateRun, normalRun], '7d', classifier, NOW).totals.medianCheckMs).toBe(40);
    expect(buildOverview([noCheckRun], '7d', null, NOW).totals.medianCheckMs).toBeNull();
    expect(buildOverview([], '7d', null, NOW).questions).toEqual([]);
  });

  it('lists at most the newest decisions', () => {
    const many = Array.from({ length: RECENT_DECISIONS + 5 }, (_, i) =>
      run(`r${i}`, NOW.toISOString(), [check({ score: 0.01, failed: null }, 'no')]),
    );
    const o = buildOverview(many, '24h', classifier, NOW);
    expect(o.recent).toHaveLength(RECENT_DECISIONS);
    expect(o.recent[0].id).toBe('r0');
  });
});
