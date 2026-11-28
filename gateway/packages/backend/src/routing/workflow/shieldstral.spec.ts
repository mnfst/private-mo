import {
  CLASSIFIER_SYSTEM_PROMPT,
  buildClassifierRequest,
  scoreFromChatCompletion,
} from './shieldstral';

const completion = (topLogprobs: unknown, content: unknown = 'yes') => ({
  choices: [
    {
      message: { role: 'assistant', content },
      logprobs: { content: [{ token: 'yes', logprob: -0.1, top_logprobs: topLogprobs }] },
    },
  ],
});

const softmax = (yes: number, no: number) => Math.exp(yes) / (Math.exp(yes) + Math.exp(no));

describe('buildClassifierRequest', () => {
  it('builds the request the model card documents', () => {
    const request = buildClassifierRequest(
      'mistralai/Shieldstral-1.0-3B',
      'You are a strict privacy reviewer.',
      'Is this a private matter?',
      'My test results came back',
    );

    expect(request).toEqual({
      model: 'mistralai/Shieldstral-1.0-3B',
      messages: [
        { role: 'system', content: CLASSIFIER_SYSTEM_PROMPT },
        {
          role: 'user',
          content:
            '<Instruct>: You are a strict privacy reviewer.\n\n' +
            '<Query>: Is this a private matter?\n\n' +
            '<Document>: [User] My test results came back',
        },
      ],
      max_tokens: 1,
      temperature: 0,
      logprobs: true,
      top_logprobs: 20,
      stream: false,
    });
  });

  it('keeps the fixed system message word for word', () => {
    expect(CLASSIFIER_SYSTEM_PROMPT).toBe(
      'Judge whether the Document meets the requirements based on the Query and the Instruction provided. Note that the answer can only be "yes" or "no".',
    );
  });
});

describe('scoreFromChatCompletion', () => {
  it('is the softmax over the yes and no candidates of the first token', () => {
    const score = scoreFromChatCompletion(
      completion([
        { token: 'yes', logprob: -0.1 },
        { token: 'no', logprob: -3 },
        { token: 'maybe', logprob: -5 },
      ]),
    );
    expect(score).toBeCloseTo(softmax(-0.1, -3), 10);
    expect(score).toBeGreaterThan(0.9);
  });

  it('accepts the spelling variants of each answer', () => {
    const score = scoreFromChatCompletion(
      completion([
        { token: ' Yes.', logprob: -4 },
        { token: '"NO"', logprob: -0.2 },
      ]),
    );
    expect(score).toBeCloseTo(softmax(-4, -0.2), 10);
    expect(scoreFromChatCompletion(completion([{ token: "'yes'", logprob: -0.5 }]))).toBeCloseTo(
      softmax(-0.5, -10),
      10,
    );
  });

  it('keeps the most likely variant of each answer', () => {
    const score = scoreFromChatCompletion(
      completion([
        { token: 'yes', logprob: -2 },
        { token: 'Yes', logprob: -0.3 },
        { token: 'no', logprob: -1.5 },
        { token: 'no.', logprob: -6 },
      ]),
    );
    expect(score).toBeCloseTo(softmax(-0.3, -1.5), 10);
  });

  it('assumes -10 for the answer missing from the candidates', () => {
    expect(scoreFromChatCompletion(completion([{ token: 'no', logprob: -0.01 }]))).toBeCloseTo(
      softmax(-10, -0.01),
      10,
    );
  });

  it('never goes below the -10 floor, like the reference helper', () => {
    const score = scoreFromChatCompletion(
      completion([
        { token: 'yes', logprob: -25 },
        { token: 'no', logprob: -0.5 },
      ]),
    );
    expect(score).toBeCloseTo(softmax(-10, -0.5), 10);
  });

  it('skips malformed candidates', () => {
    const score = scoreFromChatCompletion(
      completion([
        null,
        'yes',
        { token: 5, logprob: -1 },
        { token: 'yes' },
        { token: 'no', logprob: -1 },
      ]),
    );
    expect(score).toBeCloseTo(softmax(-10, -1), 10);
  });

  it('reads the answer text when no candidate is yes or no', () => {
    expect(scoreFromChatCompletion(completion([{ token: 'maybe', logprob: -1 }], 'Yes'))).toBe(1);
    expect(scoreFromChatCompletion(completion([], ' no.'))).toBe(0);
  });

  it('reads the answer text when the response carries no log-probabilities', () => {
    const plain = (content: unknown) => ({ choices: [{ message: { content } }] });

    expect(scoreFromChatCompletion(plain('yes'))).toBe(1);
    expect(scoreFromChatCompletion(plain('"Yes"'))).toBe(1);
    expect(scoreFromChatCompletion(plain('No, it is not'))).toBe(0);
    expect(
      scoreFromChatCompletion({ choices: [{ message: { content: 'no' }, logprobs: null }] }),
    ).toBe(0);
    expect(
      scoreFromChatCompletion({
        choices: [{ message: { content: 'yes' }, logprobs: { content: [] } }],
      }),
    ).toBe(1);
  });

  it.each([
    ['nothing', null],
    ['a text', 'yes'],
    ['an object without choices', {}],
    ['empty choices', { choices: [] }],
    ['a choice that is not an object', { choices: ['yes'] }],
    ['an answer that is neither', { choices: [{ message: { content: 'perhaps' } }] }],
    ['a non-text answer', { choices: [{ message: { content: ['yes'] } }] }],
    ['a choice without a message', { choices: [{}] }],
  ])('throws "unreadable" for %s', (_name, json) => {
    expect(() => scoreFromChatCompletion(json)).toThrow('unreadable');
  });
});
