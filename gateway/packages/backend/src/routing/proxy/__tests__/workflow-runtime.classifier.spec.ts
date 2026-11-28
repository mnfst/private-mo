import { Logger } from '@nestjs/common';
import { createPrivacyWorkflow } from 'manifest-shared';
import { CLASSIFIER_SAFETY_TIMEOUT_MS } from '../workflow-runtime.service';
import {
  chat,
  classifierResponse,
  forwardOf,
  makeRuntime,
  privacy,
  privateRoute,
  request,
  shield,
  standard,
} from './workflow-runtime.fixtures';

describe('WorkflowRuntimeService classifier calls', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warn.mockRestore();
    jest.useRealTimers();
  });

  describe('classifier failures', () => {
    it('takes the failure branch when the classifier has no usable key', async () => {
      const { runtime, fallbackService } = makeRuntime();
      fallbackService.resolveCredentialsForRoute.mockResolvedValue({
        ok: false,
        reason: 'no_provider_key',
        tenantProviderId: null,
      });

      const result = await runtime.run(privacy(), request(chat('hello')));

      expect(fallbackService.tryForwardToProvider).not.toHaveBeenCalled();
      expect(result.steps[2]).toMatchObject({
        output: 'yes',
        detail: { failed: 'no_credentials' },
      });
      expect(result.route).toEqual(privateRoute);
    });

    it.each([[429], [503]])('takes the failure branch on HTTP %i', async (status) => {
      const { runtime, fallbackService } = makeRuntime();
      fallbackService.tryForwardToProvider.mockResolvedValue(
        forwardOf(new Response('busy', { status })),
      );

      const result = await runtime.run(privacy(), request(chat('hello')));

      expect(result.steps[2].detail.failed).toBe(`http_${status}`);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(`HTTP ${status}`));
    });

    it('takes the failure branch when the answer is not JSON', async () => {
      const { runtime, fallbackService } = makeRuntime();
      fallbackService.tryForwardToProvider.mockResolvedValue(
        forwardOf(new Response('<html>oops</html>', { status: 200 })),
      );

      const result = await runtime.run(privacy(), request(chat('hello')));
      expect(result.steps[2].detail.failed).toBe('unreadable');
    });

    it('sends an unpinned route without a key label', async () => {
      const { runtime, fallbackService } = makeRuntime();
      const unpinned = createPrivacyWorkflow({
        standard,
        private: privateRoute,
        classifier: { ...shield, keyLabel: null },
      });

      await runtime.run(unpinned, request(chat('hello')));
      expect(
        fallbackService.resolveCredentialsForRoute.mock.calls[0][0].providerKeyLabel,
      ).toBeUndefined();
    });
  });

  describe('warm-up guard', () => {
    beforeEach(() => jest.useFakeTimers());

    it('does not stack calls behind a classifier that is still starting', async () => {
      const { runtime, fallbackService } = makeRuntime();
      let finishColdStart: (value: ReturnType<typeof forwardOf>) => void = () => undefined;
      fallbackService.tryForwardToProvider.mockImplementationOnce(
        () =>
          new Promise<ReturnType<typeof forwardOf>>((resolve) => {
            finishColdStart = resolve;
          }),
      );

      // First request: the classifier is cold, the step times out after 1.5 s.
      const first = runtime.run(privacy(), request(chat('hello')));
      await jest.advanceTimersByTimeAsync(1_501);
      expect((await first).steps[2].detail.failed).toBe('timeout');

      // Second request: answered at once, without another classifier call.
      const second = await runtime.run(privacy(), request(chat('hello again')));
      expect(second.steps[2]).toMatchObject({ output: 'yes', detail: { failed: 'warming_up' } });
      expect(fallbackService.tryForwardToProvider).toHaveBeenCalledTimes(1);

      // The cold start ends: the next request is classified normally again.
      finishColdStart(forwardOf(classifierResponse(-0.05, -4)));
      await jest.advanceTimersByTimeAsync(0);
      const third = await runtime.run(privacy(), request(chat('third')));
      expect(third.steps[2].detail.failed).toBeNull();
      expect(fallbackService.tryForwardToProvider).toHaveBeenCalledTimes(2);
    });

    it('lets requests run side by side while the classifier answers in time', async () => {
      const { runtime, fallbackService } = makeRuntime();
      const answers: Array<(value: ReturnType<typeof forwardOf>) => void> = [];
      fallbackService.tryForwardToProvider.mockImplementation(
        () =>
          new Promise<ReturnType<typeof forwardOf>>((resolve) => {
            answers.push(resolve);
          }),
      );

      const first = runtime.run(privacy(), request(chat('one')));
      const second = runtime.run(privacy(), request(chat('two')));
      await jest.advanceTimersByTimeAsync(200);
      expect(fallbackService.tryForwardToProvider).toHaveBeenCalledTimes(2);

      answers.forEach((answer) => answer(forwardOf(classifierResponse(-0.05, -4))));
      await jest.advanceTimersByTimeAsync(0);
      expect((await first).steps[2].detail.failed).toBeNull();
      expect((await second).steps[2].detail.failed).toBeNull();
    });

    it('gives the classifier call its own long deadline, not the step timeout', async () => {
      const timeout = jest.spyOn(AbortSignal, 'timeout');
      const { runtime } = makeRuntime();

      await runtime.run(privacy(), request(chat('hello')));

      expect(timeout).toHaveBeenCalledWith(CLASSIFIER_SAFETY_TIMEOUT_MS);
      expect(CLASSIFIER_SAFETY_TIMEOUT_MS).toBe(300_000);
      timeout.mockRestore();
    });
  });
});
