import { Logger } from '@nestjs/common';
import { createDefaultWorkflow } from 'manifest-shared';
import { CLASSIFIER_SYSTEM_PROMPT } from '../../workflow/shieldstral';
import { WorkflowRoutingError } from '../workflow-runtime.service';
import {
  chat,
  classifierResponse,
  forwardOf,
  makeRuntime,
  privacy,
  privateRoute,
  request,
  standard,
} from './workflow-runtime.fixtures';

describe('WorkflowRuntimeService', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warn.mockRestore();
    jest.useRealTimers();
  });

  describe('resolveForRequest', () => {
    it('leaves the regular routing alone when no workflow is switched on', async () => {
      const { runtime, workflows, runs, fallbackService } = makeRuntime(null);

      await expect(runtime.resolveForRequest(request(chat('hi')))).resolves.toBeNull();
      expect(workflows.getActive).toHaveBeenCalledWith('agent-1');
      expect(runs.record).not.toHaveBeenCalled();
      expect(fallbackService.tryForwardToProvider).not.toHaveBeenCalled();
    });

    it('routes to the model the workflow ends on', async () => {
      const { runtime, runs, fallbackService } = makeRuntime(createDefaultWorkflow(standard));

      const routing = await runtime.resolveForRequest(request(chat('hi')));

      expect(routing?.resolved).toEqual({
        tier: 'default',
        route: standard,
        fallback_routes: null,
        response_mode: 'buffered',
        confidence: 1,
        score: 0,
        reason: 'default',
        explicit_model_override: true,
      });
      expect(routing?.result.inferenceNodeId).toBe('standard');
      expect(runs.record).toHaveBeenCalledWith('tenant-1', 'agent-1', 'req-1', routing?.result);
      expect(fallbackService.tryForwardToProvider).not.toHaveBeenCalled();
    });

    it('asks the classifier and follows its answer', async () => {
      const { runtime, fallbackService } = makeRuntime();

      const routing = await runtime.resolveForRequest(request(chat('My biopsy came back')));

      expect(routing?.resolved.route).toEqual(privateRoute);
      expect(routing?.result.metadata).toEqual({ private: 'true' });
      expect(fallbackService.resolveCredentialsForRoute).toHaveBeenCalledWith({
        agentId: 'agent-1',
        tenantId: 'tenant-1',
        provider: 'custom:abc',
        authType: 'api_key',
        providerKeyLabel: 'Cloud Run',
      });
      const forwardArgs = fallbackService.tryForwardToProvider.mock.calls[0][0];
      expect(forwardArgs).toMatchObject({
        provider: 'custom:abc',
        apiKey: 'unwrapped-key',
        rawApiKey: 'raw-key',
        model: 'custom:abc/shield',
        stream: false,
        sessionKey: 'workflow',
        apiMode: 'chat_completions',
        authType: 'api_key',
        agentId: 'agent-1',
        tenantId: 'tenant-1',
        providerKeyLabel: 'Cloud Run',
        tenantProviderId: 'tp-1',
      });
      expect(forwardArgs.body).toMatchObject({
        model: 'custom:abc/shield',
        max_tokens: 1,
        temperature: 0,
        logprobs: true,
        top_logprobs: 20,
        stream: false,
      });
      expect(forwardArgs.body.messages[0]).toEqual({
        role: 'system',
        content: CLASSIFIER_SYSTEM_PROMPT,
      });
      expect(forwardArgs.body.messages[1].content).toContain('<Document>: My biopsy came back');
      expect(forwardArgs.signal).toBeInstanceOf(AbortSignal);
      // Never recorded as a provider attempt, never merged with saved parameters.
      expect(forwardArgs.startProviderAttempt).toBeUndefined();
      expect(forwardArgs.paramMergeContext).toBeUndefined();
    });

    it('routes to the standard model when the classifier says no', async () => {
      const { runtime, fallbackService } = makeRuntime();
      fallbackService.tryForwardToProvider.mockImplementation(async () =>
        forwardOf(classifierResponse(-5, -0.01)),
      );

      const routing = await runtime.resolveForRequest(request(chat('What is 2 + 2?')));

      expect(routing?.resolved.route).toEqual(standard);
      expect(routing?.result.metadata).toEqual({});
    });

    it('skips the classifier for a conversation the caller marked private', async () => {
      const { runtime, fallbackService } = makeRuntime();

      const routing = await runtime.resolveForRequest(
        request(chat('What is 2 + 2?', { private: 'true' })),
      );

      expect(fallbackService.tryForwardToProvider).not.toHaveBeenCalled();
      expect(routing?.resolved.route).toEqual(privateRoute);
    });

    it('reads the mark from a header as well', async () => {
      const { runtime, fallbackService } = makeRuntime();

      const routing = await runtime.resolveForRequest({
        ...request(chat('hello')),
        headers: { 'x-manifest-metadata-private': 'true' },
      });

      expect(fallbackService.tryForwardToProvider).not.toHaveBeenCalled();
      expect(routing?.resolved.route).toEqual(privateRoute);
    });

    it('classifies the chat view of a request sent through another API', async () => {
      const { runtime, fallbackService } = makeRuntime();
      const resolveChatBody = jest.fn().mockResolvedValue(chat('converted from the Responses API'));

      await runtime.resolveForRequest({
        ...request({ input: 'native', metadata: { team: 'red' } }),
        resolveChatBody,
      });

      expect(resolveChatBody).toHaveBeenCalledTimes(1);
      expect(
        fallbackService.tryForwardToProvider.mock.calls[0][0].body.messages[1].content,
      ).toContain('<Document>: converted from the Responses API');
    });

    it('fails the request when the walk cannot reach a model', async () => {
      const broken = privacy();
      const nodes = broken.nodes.map((node) =>
        node.type === 'classifier' ? { ...node, outputs: { yes: 'private', no: null } } : node,
      );
      const { runtime, runs, fallbackService } = makeRuntime({ ...broken, nodes });
      fallbackService.tryForwardToProvider.mockImplementation(async () =>
        forwardOf(classifierResponse(-5, -0.01)),
      );

      const attempt = runtime.resolveForRequest(request(chat('hello')));

      await expect(attempt).rejects.toBeInstanceOf(WorkflowRoutingError);
      await expect(attempt).rejects.toThrow(
        'The workflow could not pick a model: The "no" branch of "Private matter?" is not connected to a step.',
      );
      // The failed walk is still part of the history.
      expect(runs.record).toHaveBeenCalledTimes(1);
    });

    it('fails the request when the last step has no model', async () => {
      const { runtime } = makeRuntime(createDefaultWorkflow(null));

      await expect(runtime.resolveForRequest(request(chat('hello')))).rejects.toThrow(
        'The workflow could not pick a model: the last step has no model.',
      );
    });
  });
});
