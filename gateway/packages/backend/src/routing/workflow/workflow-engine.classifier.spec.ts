import type { WorkflowClassify } from './workflow-engine';
import { runWorkflow } from './workflow-engine';
import { input, privacy, scoring, withClassifier } from './__tests__/workflow-engine.fixtures';

describe('runWorkflow classifier step', () => {
  it('needs a score strictly above the threshold to say yes', async () => {
    const atThreshold = await runWorkflow(privacy(), input(), scoring(0.13));
    expect(atThreshold.steps[2].output).toBe('no');

    const strict = withClassifier({ threshold: 0.9 });
    expect((await runWorkflow(strict, input(), scoring(0.89))).steps[2].output).toBe('no');
    expect((await runWorkflow(strict, input(), scoring(0.91))).steps[2].output).toBe('yes');
  });

  it('reports the score of each question when the classifier gives them', async () => {
    const classify: WorkflowClassify = jest.fn(async () => ({
      score: 0.8,
      scores: [0.8, 0.02, 0.0104],
    }));
    const result = await runWorkflow(privacy(), input(), classify);

    expect(result.steps[2].detail).toMatchObject({ score: 0.8, scores: '0.800, 0.020, 0.010' });
    const single = await runWorkflow(privacy(), input(), scoring(0.8));
    expect(single.steps[2].detail).not.toHaveProperty('scores');
  });

  it('does not call the classifier for an empty message', async () => {
    const classify = scoring(1);
    const result = await runWorkflow(privacy(), input({ message: '' }), classify);

    expect(classify).not.toHaveBeenCalled();
    expect(result.steps[2]).toMatchObject({
      output: 'no',
      detail: { skipped: 'empty_message', score: null, verdict: 'no', failed: null },
    });
    expect(result.inferenceNodeId).toBe('standard');
  });

  it('takes the failure branch when the classifier fails', async () => {
    const classify: WorkflowClassify = jest.fn(async () => {
      throw new Error('http_503');
    });
    const result = await runWorkflow(privacy(), input(), classify);

    expect(result.steps[2]).toMatchObject({
      output: 'yes',
      detail: { score: null, verdict: 'yes', failed: 'http_503' },
    });
    expect(result.inferenceNodeId).toBe('private');
    expect(result.error).toBeNull();
  });

  it('follows a failure branch set to "no"', async () => {
    const classify: WorkflowClassify = jest.fn(async () => {
      throw new Error('no_credentials');
    });
    const result = await runWorkflow(withClassifier({ onError: 'no' }), input(), classify);

    expect(result.steps[2]).toMatchObject({
      output: 'no',
      detail: { verdict: 'no', failed: 'no_credentials' },
    });
    expect(result.inferenceNodeId).toBe('standard');
  });

  it('never copies a raw error message into the trace', async () => {
    const leaky: WorkflowClassify = jest.fn(async () => {
      throw new Error('connect ECONNREFUSED https://secret.example/v1?key=abc');
    });
    expect((await runWorkflow(privacy(), input(), leaky)).steps[2].detail.failed).toBe('error');

    const notAnError: WorkflowClassify = jest.fn(async () => {
      throw 'boom';
    });
    expect((await runWorkflow(privacy(), input(), notAnError)).steps[2].detail.failed).toBe(
      'error',
    );
  });

  it('survives a classifier that throws before returning a promise', async () => {
    const classify = jest.fn(() => {
      throw new Error('unreadable');
    }) as unknown as WorkflowClassify;
    const result = await runWorkflow(privacy(), input(), classify);
    expect(result.steps[2].detail.failed).toBe('unreadable');
  });

  it.each([Number.NaN, -0.1, 1.2, 'high' as unknown as number])(
    'treats the score %p as unreadable',
    async (score) => {
      const result = await runWorkflow(privacy(), input(), scoring(score));
      expect(result.steps[2]).toMatchObject({
        output: 'yes',
        detail: { failed: 'unreadable', score: null },
      });
    },
  );

  it('fails a classifier step that has no model without calling it', async () => {
    const classify = scoring(1);
    const result = await runWorkflow(withClassifier({ route: null }), input(), classify);

    expect(classify).not.toHaveBeenCalled();
    expect(result.steps[2]).toMatchObject({
      output: 'yes',
      detail: { failed: 'no_model', model: null },
    });
  });

  describe('timeout', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('stops waiting after the step timeout and leaves the call running', async () => {
      let rejectLate: (error: Error) => void = () => undefined;
      const classify: WorkflowClassify = jest.fn(
        () =>
          new Promise<{ score: number }>((_resolve, reject) => {
            rejectLate = reject;
          }),
      );
      const pending = runWorkflow(withClassifier({ timeoutMs: 1500 }), input(), classify);

      await jest.advanceTimersByTimeAsync(1499);
      let settled = false;
      void pending.then(() => {
        settled = true;
      });
      await jest.advanceTimersByTimeAsync(0);
      expect(settled).toBe(false);

      await jest.advanceTimersByTimeAsync(1);
      const result = await pending;
      expect(result.steps[2]).toMatchObject({
        output: 'yes',
        detail: { failed: 'timeout', score: null },
      });
      expect(result.inferenceNodeId).toBe('private');

      // The abandoned call fails later: it must not surface as an unhandled rejection.
      rejectLate(new Error('http_503'));
      await jest.advanceTimersByTimeAsync(0);
    });

    it('clears the timer when the classifier answers in time', async () => {
      const result = await runWorkflow(privacy(), input(), scoring(0.8));
      expect(result.steps[2].output).toBe('yes');
      expect(jest.getTimerCount()).toBe(0);
    });
  });
});
