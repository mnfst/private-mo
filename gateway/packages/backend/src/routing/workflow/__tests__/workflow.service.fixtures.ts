import type { Repository } from 'typeorm';
import { createPrivacyWorkflow, type ModelRoute, type WorkflowDefinition } from 'manifest-shared';
import { AgentWorkflow } from '../../../entities/agent-workflow.entity';
import type { ModelDiscoveryService } from '../../../model-discovery/model-discovery.service';
import type { DiscoveredModel } from '../../../model-discovery/model-fetcher';
import type { RoutingCacheService } from '../../routing-core/routing-cache.service';
import { WorkflowService } from '../workflow.service';

/** Shared by the WorkflowService specs. */
export const standard: ModelRoute = {
  provider: 'openai',
  authType: 'api_key',
  model: 'gpt-4o',
  keyLabel: null,
};
export const privateRoute: ModelRoute = {
  provider: 'mistral',
  authType: 'api_key',
  model: 'private-1',
  keyLabel: null,
};
export const shield: ModelRoute = {
  provider: 'custom:abc',
  authType: 'api_key',
  model: 'custom:abc/shield',
  keyLabel: null,
};

export const complete = (): WorkflowDefinition =>
  createPrivacyWorkflow({ standard, private: privateRoute, classifier: shield });

export function row(overrides: Partial<AgentWorkflow> = {}): AgentWorkflow {
  return Object.assign(new AgentWorkflow(), {
    agent_id: 'agent-1',
    tenant_id: 'tenant-1',
    enabled: false,
    definition: complete(),
    created_at: '2026-11-28T10:00:00.000Z',
    updated_at: '2026-11-28T10:00:00.000Z',
    ...overrides,
  });
}

export function makeService(stored: AgentWorkflow | null = null, models: DiscoveredModel[] = []) {
  const repo = {
    findOne: jest.fn().mockResolvedValue(stored),
    save: jest.fn(async (value: AgentWorkflow) => value),
  };
  const listeners: Array<(agentId: string) => void> = [];
  const routingCache = {
    invalidateAgent: jest.fn((agentId: string) => listeners.forEach((listen) => listen(agentId))),
    addInvalidationListener: jest.fn((listener: (agentId: string) => void) => {
      listeners.push(listener);
    }),
  };
  const discoveryService = { getModelsForAgent: jest.fn().mockResolvedValue(models) };
  const service = new WorkflowService(
    repo as unknown as Repository<AgentWorkflow>,
    routingCache as unknown as RoutingCacheService,
    discoveryService as unknown as ModelDiscoveryService,
  );
  return { service, repo, routingCache, discoveryService };
}
