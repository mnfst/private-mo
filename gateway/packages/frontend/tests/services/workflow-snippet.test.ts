import { describe, it, expect } from 'vitest';
import {
  createDefaultWorkflow,
  createPrivacyWorkflow,
  type WorkflowDefinition,
  type WorkflowInferenceNode,
} from 'manifest-shared';
import {
  clientSnippet,
  metadataHeaderName,
  returnedMetadataKeys,
} from '../../src/services/workflow-snippet';

const empty = () => createDefaultWorkflow(null);
const privacy = () => createPrivacyWorkflow({ standard: null, private: null, classifier: null });

function withMarks(...marks: Record<string, string>[]): WorkflowDefinition {
  const base = empty();
  const model = base.nodes[1] as WorkflowInferenceNode;
  const nodes = marks.map((metadata, i) => ({ ...model, id: `m${i}`, metadata }));
  return { ...base, nodes: [base.nodes[0], ...nodes] };
}

describe('returnedMetadataKeys', () => {
  it('lists nothing when no model step marks its responses', () => {
    expect(returnedMetadataKeys(empty())).toEqual([]);
  });

  it('lists each key once, in the order the model steps appear', () => {
    const definition = withMarks({ tier: 'pro', private: 'true' }, { private: 'true', lang: 'fr' });
    expect(returnedMetadataKeys(definition)).toEqual(['tier', 'private', 'lang']);
  });

  it('ignores steps that are not models', () => {
    expect(returnedMetadataKeys(privacy())).toEqual(['private']);
  });
});

describe('metadataHeaderName', () => {
  it('uses the first returned key', () => {
    expect(metadataHeaderName(withMarks({ Tier: 'pro' }))).toBe('x-manifest-metadata-tier');
  });

  it('defaults to the private key when nothing is returned', () => {
    expect(metadataHeaderName(empty())).toBe('x-manifest-metadata-private');
  });
});

describe('clientSnippet', () => {
  it('points the OpenAI client at the given base URL', () => {
    const code = clientSnippet('https://gw.example/v1', empty());
    expect(code).toContain("baseURL: 'https://gw.example/v1'");
    expect(code).toContain("import OpenAI from 'openai';");
  });

  it('shows the first returned key in the example comment', () => {
    expect(clientSnippet('u', withMarks({ tier: 'pro' }))).toContain('{ tier: "true" }');
  });

  it('falls back to the private key in the example comment', () => {
    expect(clientSnippet('u', empty())).toContain('{ private: "true" }');
  });
});
