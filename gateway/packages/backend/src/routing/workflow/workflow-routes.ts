import {
  WORKFLOW_DEFAULT_MODELS,
  createPrivacyWorkflow,
  type ModelRoute,
  type WorkflowDefinition,
} from 'manifest-shared';
import type { DiscoveredModel } from '../../model-discovery/model-fetcher';
import { resolveModelRoute } from '../routing-core/resolve-model-route';

/**
 * The route as routing stores it: canonical provider and internal model id,
 * whichever published name the caller used. A route discovery does not know
 * is kept as given, exactly like a custom tier's model.
 */
export function canonicalRoute(route: ModelRoute, models: readonly DiscoveredModel[]): ModelRoute {
  const scope = { provider: route.provider, authType: route.authType, keyLabel: route.keyLabel };
  const resolution = resolveModelRoute(route.model, models, scope);
  const canonical = resolution.ok ? resolution.route : route;
  return {
    provider: canonical.provider,
    authType: canonical.authType,
    model: canonical.model,
    keyLabel: canonical.keyLabel ?? null,
  };
}

/** A copy of the workflow whose classifier and model steps carry canonical routes. */
export function canonicalizeWorkflowRoutes(
  definition: WorkflowDefinition,
  models: readonly DiscoveredModel[],
): WorkflowDefinition {
  return {
    ...definition,
    nodes: definition.nodes.map((node) => {
      if (node.type !== 'classifier' && node.type !== 'inference') return node;
      if (!node.route) return node;
      return { ...node, route: canonicalRoute(node.route, models) };
    }),
  };
}

/** Whether any step of the workflow names a model. */
export function workflowHasRoutes(definition: WorkflowDefinition): boolean {
  return definition.nodes.some(
    (node) => (node.type === 'classifier' || node.type === 'inference') && node.route !== null,
  );
}

/** The route of a model the harness can reach under this name, or null. */
function connectedRoute(name: string, models: readonly DiscoveredModel[]): ModelRoute | null {
  const resolution = resolveModelRoute(name, models);
  return resolution.ok ? { ...resolution.route, keyLabel: null } : null;
}

/**
 * The workflow a harness starts with: the privacy flow, with each step's model
 * filled in when the harness has it connected. The standard model falls back
 * to what the harness routes to today.
 */
export function defaultWorkflow(
  models: readonly DiscoveredModel[],
  currentRoute: ModelRoute | null,
): WorkflowDefinition {
  return createPrivacyWorkflow({
    classifier: connectedRoute(WORKFLOW_DEFAULT_MODELS.classifier, models),
    private: connectedRoute(WORKFLOW_DEFAULT_MODELS.private, models),
    standard: connectedRoute(WORKFLOW_DEFAULT_MODELS.standard, models) ?? currentRoute,
  });
}
