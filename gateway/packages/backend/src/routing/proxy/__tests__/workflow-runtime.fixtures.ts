import { createPrivacyWorkflow, type ModelRoute, type WorkflowDefinition } from 'manifest-shared';
import type { WorkflowService } from '../../workflow/workflow.service';
import type { WorkflowRunService } from '../../workflow/workflow-run.service';
import type { ProxyFallbackService } from '../proxy-fallback.service';
import { WorkflowRuntimeService } from '../workflow-runtime.service';

/** Shared by the WorkflowRuntimeService specs. */
export const standard: ModelRoute = { provider: 'openai', authType: 'api_key', model: 'gpt-4o' };
export const privateRoute: ModelRoute = {
  provider: 'mistral',
  authType: 'api_key',
  model: 'private-1',
};
export const shield: ModelRoute = {
  provider: 'custom:abc',
  authType: 'api_key',
  model: 'custom:abc/shield',
  keyLabel: 'Cloud Run',
};

export const privacy = (): WorkflowDefinition =>
  createPrivacyWorkflow({ standard, private: privateRoute, classifier: shield });

export const classifierResponse = (yes: number, no: number, status = 200) =>
  new Response(
    JSON.stringify({
      choices: [
        {
          message: { content: yes > no ? 'yes' : 'no' },
          logprobs: {
            content: [
              {
                top_logprobs: [
                  { token: 'yes', logprob: yes },
                  { token: 'no', logprob: no },
                ],
              },
            ],
          },
        },
      ],
    }),
    { status, headers: { 'content-type': 'application/json' } },
  );

export const forwardOf = (response: Response) => ({
  response,
  isGoogle: false,
  isAnthropic: false,
  isChatGpt: false,
});

export const credentials = {
  ok: true as const,
  apiKey: 'unwrapped-key',
  rawApiKey: 'raw-key',
  resourceUrl: undefined,
  providerRegion: null,
  tenantProviderId: 'tp-1',
  keyLabel: 'Cloud Run',
};

/** The part of the forward options these tests look at. */
export interface ForwardArgs {
  body: { messages: Array<{ role: string; content: string }>; [key: string]: unknown };
  [key: string]: unknown;
}

export function makeRuntime(active: WorkflowDefinition | null = privacy()) {
  const workflows = { getActive: jest.fn().mockResolvedValue(active) };
  const runs = { record: jest.fn().mockResolvedValue(undefined) };
  const fallbackService = {
    resolveCredentialsForRoute: jest.fn().mockResolvedValue(credentials),
    tryForwardToProvider: jest.fn(async (_args: ForwardArgs) =>
      forwardOf(classifierResponse(-0.05, -4)),
    ),
  };
  const runtime = new WorkflowRuntimeService(
    workflows as unknown as WorkflowService,
    runs as unknown as WorkflowRunService,
    fallbackService as unknown as ProxyFallbackService,
  );
  // Retries of a busy classifier pause for seconds: tests do not wait for real.
  const pause = jest.fn().mockResolvedValue(undefined);
  (runtime as unknown as { pause: typeof pause }).pause = pause;
  return { runtime, workflows, runs, fallbackService, pause };
}

export const chat = (content: string, metadata?: Record<string, string>) => ({
  model: 'whatever-the-sdk-sends',
  messages: [{ role: 'user', content }],
  ...(metadata ? { metadata } : {}),
});

export const request = (body: Record<string, unknown>) => ({
  agentId: 'agent-1',
  tenantId: 'tenant-1',
  body,
  headers: {},
  requestId: 'req-1',
});
