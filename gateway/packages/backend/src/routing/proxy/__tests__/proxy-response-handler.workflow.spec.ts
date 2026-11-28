import { buildMetaHeaders, handleNonStreamResponse } from '../proxy-response-handler';
import type { RoutingMeta } from '../proxy.service';

function makeMeta(overrides: Partial<RoutingMeta> = {}): RoutingMeta {
  return {
    tier: 'direct',
    model: 'private-1',
    provider: 'mistral',
    confidence: 1,
    reason: 'direct',
    ...overrides,
  };
}

const workflow = {
  path: 'request>already-private:false>privacy-check:yes>private',
  metadata: { private: 'true', team: 'red' },
};

function mockResponse() {
  const headers: Record<string, string> = {};
  const res = {
    status: jest.fn().mockReturnThis(),
    setHeader: jest.fn((key: string, value: string) => {
      headers[key] = value;
    }),
    json: jest.fn(),
  };
  return { res, headers };
}

const forwardOf = (body: unknown) => ({
  response: {
    json: jest.fn().mockResolvedValue(body),
    headers: { get: jest.fn().mockReturnValue('application/json') },
  },
  isGoogle: false,
  isAnthropic: false,
  isChatGpt: false,
  isResponses: false,
});

describe('workflow outcome on the response', () => {
  describe('buildMetaHeaders', () => {
    it('adds the path and one header per metadata entry', () => {
      const headers = buildMetaHeaders(makeMeta({ workflow }));

      expect(headers['X-Manifest-Workflow-Path']).toBe(workflow.path);
      expect(headers['X-Manifest-Metadata-private']).toBe('true');
      expect(headers['X-Manifest-Metadata-team']).toBe('red');
      expect(headers['X-Manifest-Model']).toBe('private-1');
    });

    it('adds only the path when the model step returns no metadata', () => {
      const headers = buildMetaHeaders(
        makeMeta({ workflow: { path: 'request>standard', metadata: {} } }),
      );

      expect(headers['X-Manifest-Workflow-Path']).toBe('request>standard');
      expect(Object.keys(headers).some((name) => name.startsWith('X-Manifest-Metadata-'))).toBe(
        false,
      );
    });

    it('adds nothing for a request no workflow routed', () => {
      const headers = buildMetaHeaders(makeMeta());

      expect(headers).not.toHaveProperty('X-Manifest-Workflow-Path');
      expect(Object.keys(headers).some((name) => name.startsWith('X-Manifest-Metadata-'))).toBe(
        false,
      );
    });
  });

  describe('handleNonStreamResponse', () => {
    const completion = () => ({
      id: 'chatcmpl-1',
      choices: [{ message: { role: 'assistant', content: 'hello' } }],
      usage: { prompt_tokens: 3, completion_tokens: 1 },
    });

    it('copies the metadata onto the JSON body next to the headers', async () => {
      const { res, headers } = mockResponse();
      const meta = makeMeta({ workflow });

      await handleNonStreamResponse(
        res as never,
        forwardOf(completion()) as never,
        meta,
        buildMetaHeaders(meta),
        {} as never,
      );

      expect(res.json).toHaveBeenCalledWith({
        ...completion(),
        metadata: { private: 'true', team: 'red' },
      });
      expect(res.json.mock.calls[0][0].metadata).not.toBe(workflow.metadata);
      expect(headers['X-Manifest-Metadata-private']).toBe('true');
    });

    it('leaves the body alone when the model step returns no metadata', async () => {
      const { res } = mockResponse();
      const meta = makeMeta({ workflow: { path: 'request>standard', metadata: {} } });

      await handleNonStreamResponse(
        res as never,
        forwardOf(completion()) as never,
        meta,
        {},
        {} as never,
      );

      expect(res.json).toHaveBeenCalledWith(completion());
    });

    it('leaves the body alone for a request no workflow routed', async () => {
      const { res } = mockResponse();

      await handleNonStreamResponse(
        res as never,
        forwardOf(completion()) as never,
        makeMeta(),
        {},
        {} as never,
      );

      expect(res.json).toHaveBeenCalledWith(completion());
    });

    it.each([[['a', 'b']], ['plain text'], [null]])(
      'does not touch a body that is not a JSON object (%p)',
      async (body) => {
        const { res } = mockResponse();

        await handleNonStreamResponse(
          res as never,
          forwardOf(body) as never,
          makeMeta({ workflow }),
          {},
          {} as never,
        );

        expect(res.json).toHaveBeenCalledWith(body);
      },
    );
  });
});
