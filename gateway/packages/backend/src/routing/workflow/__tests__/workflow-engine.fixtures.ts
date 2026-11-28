import {
  createPrivacyWorkflow,
  type ModelRoute,
  type WorkflowClassifierNode,
  type WorkflowDefinition,
} from 'manifest-shared';
import type { WorkflowClassify, WorkflowInput } from '../workflow-engine';

/** Shared by the workflow engine specs: the privacy workflow and its three models. */
export const standard: ModelRoute = { provider: 'openai', authType: 'api_key', model: 'gpt-4o' };
export const privateRoute: ModelRoute = {
  provider: 'mistral',
  authType: 'api_key',
  model: 'private-1',
};
export const shield: ModelRoute = {
  provider: 'custom:s',
  authType: 'api_key',
  model: 'shieldstral',
};

export const input = (overrides: Partial<WorkflowInput> = {}): WorkflowInput => ({
  metadata: {},
  headers: {},
  message: 'My doctor said the results are bad',
  ...overrides,
});

export const privacy = (): WorkflowDefinition =>
  createPrivacyWorkflow({ standard, private: privateRoute, classifier: shield });

export const scoring = (score: number): jest.MockedFunction<WorkflowClassify> =>
  jest.fn<ReturnType<WorkflowClassify>, Parameters<WorkflowClassify>>(async () => ({ score }));

export function withClassifier(patch: Partial<WorkflowClassifierNode>): WorkflowDefinition {
  const definition = privacy();
  return {
    ...definition,
    nodes: definition.nodes.map((node) =>
      node.type === 'classifier' ? { ...node, ...patch } : node,
    ),
  };
}
