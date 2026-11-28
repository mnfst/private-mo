import { Logger } from '@nestjs/common';
import { CLASSIFIER_RETRY_DELAYS_MS } from '../workflow-runtime.service';
import {
  chat,
  classifierResponse,
  forwardOf,
  makeRuntime,
  privacy,
  request,
  type ForwardArgs,
} from './workflow-runtime.fixtures';

const busy = (status = 503) => forwardOf(new Response('starting', { status }));
const answers = (yes: number, no: number) => forwardOf(classifierResponse(yes, no));
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));
const queryOf = (args: ForwardArgs) =>
  args.body.messages[1].content.split('<Query>: ')[1].split('\n')[0];

describe('WorkflowRuntimeService questions and busy classifier', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => warn.mockRestore());

  it('asks every question at once and goes by the highest score', async () => {
    const { runtime, fallbackService } = makeRuntime();
    const logprobs = [
      [-5, -0.01],
      [-0.2, -1.8],
      [-6, -0.01],
    ];
    let call = 0;
    fallbackService.tryForwardToProvider.mockImplementation(async () => {
      const [yes, no] = logprobs[call++];
      return answers(yes, no);
    });

    const result = await runtime.run(privacy(), request(chat('Je pleure tous les soirs')));

    const calls = fallbackService.tryForwardToProvider.mock.calls.map(([args]) => args);
    expect(calls.map(queryOf)).toEqual([
      'Does the user describe being sick, injured, or having a health problem or symptom?',
      'Does the user describe being sad, anxious, depressed, or emotionally unwell?',
      'Does the user describe being a victim of violence, abuse, or harassment?',
    ]);
    expect(new Set(calls.map((args) => args.signal)).size).toBe(1);
    const detail = result.steps[2].detail;
    expect(detail.score).toBeCloseTo(0.832, 3);
    expect(detail.scores).toBe('0.007, 0.832, 0.002');
    expect(result.steps[2].output).toBe('yes');
  });

  it.each([[429], [502], [503], [504]])(
    'fails at once on HTTP %i and keeps calling until the classifier answers',
    async (status) => {
      const { runtime, fallbackService, pause } = makeRuntime();
      fallbackService.tryForwardToProvider
        .mockImplementationOnce(async () => busy(status))
        .mockImplementationOnce(async () => answers(-5, -0.01))
        .mockImplementationOnce(async () => answers(-5, -0.01))
        .mockImplementationOnce(async () => busy(status));

      const result = await runtime.run(privacy(), request(chat('hello')));
      expect(result.steps[2]).toMatchObject({
        output: 'yes',
        detail: { failed: `http_${status}` },
      });

      await flush();
      // One busy retry, then an answer: the warm-up stops there.
      expect(pause.mock.calls.map(([ms]) => ms)).toEqual(CLASSIFIER_RETRY_DELAYS_MS.slice(0, 2));
      expect(fallbackService.tryForwardToProvider).toHaveBeenCalledTimes(5);
      const after = await runtime.run(privacy(), request(chat('again')));
      expect(after.steps[2].detail.failed).toBeNull();
    },
  );

  it('answers later requests with "warming up" while the busy classifier is retried', async () => {
    const { runtime, fallbackService, pause } = makeRuntime();
    let resume: () => void = () => undefined;
    pause.mockImplementationOnce(() => new Promise<void>((resolve) => (resume = resolve)));
    fallbackService.tryForwardToProvider.mockImplementation(async () => busy());

    await runtime.run(privacy(), request(chat('hello')));
    const second = await runtime.run(privacy(), request(chat('hello again')));

    expect(second.steps[2]).toMatchObject({ output: 'yes', detail: { failed: 'warming_up' } });
    expect(fallbackService.tryForwardToProvider).toHaveBeenCalledTimes(3);
    resume();
    await flush();
  });

  it('gives up after the last pause and lets the next request try again', async () => {
    const { runtime, fallbackService, pause } = makeRuntime();
    fallbackService.tryForwardToProvider.mockImplementation(async () => busy());

    await runtime.run(privacy(), request(chat('hello')));
    await flush();

    expect(pause.mock.calls.map(([ms]) => ms)).toEqual(CLASSIFIER_RETRY_DELAYS_MS);
    const calls = 3 + CLASSIFIER_RETRY_DELAYS_MS.length;
    expect(fallbackService.tryForwardToProvider).toHaveBeenCalledTimes(calls);
    const next = await runtime.run(privacy(), request(chat('next')));
    expect(next.steps[2].detail.failed).toBe('http_503');
  });

  it('stops warming up when the classifier fails for another reason', async () => {
    const { runtime, fallbackService, pause } = makeRuntime();
    fallbackService.tryForwardToProvider
      .mockImplementationOnce(async () => busy())
      .mockImplementationOnce(async () => answers(-5, -0.01))
      .mockImplementationOnce(async () => answers(-5, -0.01))
      .mockImplementationOnce(async () => forwardOf(new Response('no', { status: 401 })));

    await runtime.run(privacy(), request(chat('hello')));
    await flush();

    expect(pause).toHaveBeenCalledTimes(1);
    expect(fallbackService.tryForwardToProvider).toHaveBeenCalledTimes(4);
  });

  it('warms up a step that has no question left to ask with', async () => {
    const { runtime, fallbackService } = makeRuntime();
    const definition = privacy();
    const nodes = definition.nodes.map((node) =>
      node.type === 'classifier' ? { ...node, questions: ['Only one?'] } : node,
    );
    fallbackService.tryForwardToProvider
      .mockImplementationOnce(async (args: ForwardArgs) => {
        // The step loses its questions while the first call is in flight.
        (nodes.find((n) => n.type === 'classifier') as { questions: string[] }).questions.pop();
        void args;
        return busy();
      })
      .mockImplementation(async () => answers(-5, -0.01));

    await runtime.run({ ...definition, nodes }, request(chat('hello')));
    await flush();

    const last = fallbackService.tryForwardToProvider.mock.calls.at(-1)![0];
    expect(queryOf(last)).toBe('');
  });

  it('waits for real between retries', async () => {
    jest.useFakeTimers();
    const { runtime } = makeRuntime();
    delete (runtime as unknown as { pause?: unknown }).pause;
    const waited = (runtime as unknown as { pause(ms: number): Promise<void> }).pause(2_000);
    let done = false;
    void waited.then(() => (done = true));
    await jest.advanceTimersByTimeAsync(1_999);
    expect(done).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
    jest.useRealTimers();
  });
});
