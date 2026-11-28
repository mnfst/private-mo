import type { WorkflowState } from 'manifest-shared';

export interface WorkflowHealthCheck {
  key: 'workflow' | 'classifier' | 'private';
  label: string;
  ok: boolean;
}

/**
 * The three things the privacy route needs, read from the saved workflow:
 * the workflow is on, its privacy check has a model, and the branch the check
 * sends sensitive messages to ends on a model.
 */
export function workflowHealth(state: WorkflowState | null | undefined): WorkflowHealthCheck[] {
  const nodes = state?.definition.nodes ?? [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const blocked = new Set((state?.issues ?? []).map((i) => i.nodeId));
  const classifier = nodes.find((n) => n.type === 'classifier');
  const target = classifier ? byId.get(classifier.outputs.yes ?? '') : undefined;
  const hasModel = (n: (typeof nodes)[number] | undefined) =>
    !!n && 'route' in n && !!n.route && !blocked.has(n.id);

  return [
    { key: 'workflow', label: 'Workflow on', ok: !!state?.enabled },
    { key: 'classifier', label: 'Privacy check ready', ok: hasModel(classifier) },
    {
      key: 'private',
      label: 'Private model connected',
      ok: target?.type === 'inference' && hasModel(target),
    },
  ];
}
