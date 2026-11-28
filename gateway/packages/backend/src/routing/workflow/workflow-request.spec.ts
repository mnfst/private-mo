import type { WorkflowRunResult } from 'manifest-shared';
import {
  WORKFLOW_MESSAGE_MAX_CHARS,
  buildWorkflowInput,
  lastUserMessage,
  workflowHeaders,
  workflowMetadata,
  workflowPathHeader,
} from './workflow-request';

describe('workflowHeaders', () => {
  it('lower-cases names and keeps single text values only', () => {
    expect(
      workflowHeaders({
        'X-Tier': 'gold',
        accept: ['a', 'b'],
        'x-empty': undefined,
        'x-number': 3,
      }),
    ).toEqual({ 'x-tier': 'gold' });
  });

  it('returns nothing when there are no headers', () => {
    expect(workflowHeaders(undefined)).toEqual({});
  });
});

describe('workflowMetadata', () => {
  it('reads the body metadata object', () => {
    expect(workflowMetadata({ metadata: { private: 'true', lang: ' fr ' } }, {})).toEqual({
      private: 'true',
      lang: 'fr',
    });
  });

  it('reads x-manifest-metadata-* headers', () => {
    expect(
      workflowMetadata(undefined, {
        'x-manifest-metadata-private': 'true',
        'x-manifest-tier': 'ignored',
      }),
    ).toEqual({ private: 'true' });
  });

  it('lets the body win over a header with the same key', () => {
    expect(
      workflowMetadata(
        { metadata: { Private: 'false' } },
        { 'x-manifest-metadata-private': 'true', 'x-manifest-metadata-team': 'a' },
      ),
    ).toEqual({ private: 'false', team: 'a' });
  });

  it('ignores entries that are not usable text', () => {
    expect(
      workflowMetadata(
        { metadata: { count: 3, empty: '  ', nested: { a: 1 }, '  ': 'x', ok: 'yes' } },
        { 'x-manifest-metadata-': 'no-key' },
      ),
    ).toEqual({ ok: 'yes' });
  });

  it.each([['text'], [['a', 'b']], [null], [undefined]])(
    'ignores a metadata field that is %p',
    (metadata) => {
      expect(workflowMetadata({ metadata }, {})).toEqual({});
    },
  );
});

describe('lastUserMessage', () => {
  it('returns the last user message of the conversation', () => {
    expect(
      lastUserMessage({
        messages: [
          { role: 'system', content: 'You are helpful' },
          { role: 'user', content: 'first question' },
          { role: 'assistant', content: 'an answer' },
          { role: 'user', content: '  second question  ' },
          { role: 'tool', content: 'tool output' },
        ],
      }),
    ).toBe('second question');
  });

  it('joins the text parts of a multi-part message', () => {
    expect(
      lastUserMessage({
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: 'look at this' },
              { type: 'image_url', image_url: { url: 'https://example.com/a.png' } },
              { type: 'text', text: 'scan result' },
            ],
          },
        ],
      }),
    ).toBe('look at this scan result');
  });

  it("peels an agent's metadata envelope off the message", () => {
    const wrapped =
      'Sender (untrusted metadata):\n```json\n{ "label": "openclaw-tui" }\n```\n\nI feel anxious lately';
    expect(lastUserMessage({ messages: [{ role: 'user', content: wrapped }] })).toBe(
      'I feel anxious lately',
    );
  });

  it('skips user messages without text', () => {
    expect(
      lastUserMessage({
        messages: [
          { role: 'user', content: 'the real one' },
          { role: 'user', content: '' },
          { role: 'user', content: [{ type: 'image_url', image_url: { url: 'x' } }] },
        ],
      }),
    ).toBe('the real one');
  });

  it('ignores entries that are not messages', () => {
    expect(
      lastUserMessage({
        messages: [null, 'text', { content: 'no role' }, { role: 'user', content: 'kept' }],
      }),
    ).toBe('kept');
  });

  it.each([[undefined], [{}], [{ messages: 'nope' }], [{ messages: [] }]])(
    'returns an empty text for %p',
    (body) => {
      expect(lastUserMessage(body as Record<string, unknown> | undefined)).toBe('');
    },
  );

  it('cuts a very long message', () => {
    const long = 'a'.repeat(WORKFLOW_MESSAGE_MAX_CHARS + 500);
    expect(lastUserMessage({ messages: [{ role: 'user', content: long }] })).toHaveLength(
      WORKFLOW_MESSAGE_MAX_CHARS,
    );
  });
});

describe('buildWorkflowInput', () => {
  it('takes metadata from the body and the message from the chat view', () => {
    const body = { input: 'native body', metadata: { private: 'true' } };
    const chatBody = { messages: [{ role: 'user', content: 'converted message' }] };

    expect(buildWorkflowInput(body, chatBody, { 'X-Team': 'red' })).toEqual({
      metadata: { private: 'true' },
      headers: { 'x-team': 'red' },
      message: 'converted message',
    });
  });

  it('copes with a request that has nothing to read', () => {
    expect(buildWorkflowInput(undefined, undefined, undefined)).toEqual({
      metadata: {},
      headers: {},
      message: '',
    });
  });
});

describe('workflowPathHeader', () => {
  const step = (
    nodeId: string,
    type: WorkflowRunResult['steps'][number]['type'],
    output: string | null,
  ): WorkflowRunResult['steps'][number] => ({
    nodeId,
    type,
    label: nodeId,
    output,
    durationMs: 0,
    detail: {},
  });

  it('lists each step with the branch it took', () => {
    expect(
      workflowPathHeader({
        steps: [
          step('request', 'start', 'next'),
          step('already-private', 'condition', 'false'),
          step('privacy-check', 'classifier', 'yes'),
          step('private', 'inference', null),
        ],
      }),
    ).toBe('request>already-private:false>privacy-check:yes>private');
  });

  it('is empty for a run that took no step', () => {
    expect(workflowPathHeader({ steps: [] })).toBe('');
  });
});
