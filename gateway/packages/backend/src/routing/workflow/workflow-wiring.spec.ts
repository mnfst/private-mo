import 'reflect-metadata';
import { ModelDiscoveryService } from '../../model-discovery/model-discovery.service';
import { ProxyFallbackService } from '../proxy/proxy-fallback.service';
import { ProxyModule } from '../proxy/proxy.module';
import { ProxyService } from '../proxy/proxy.service';
import { WorkflowRuntimeService } from '../proxy/workflow-runtime.service';
import { ResolveService } from '../resolve/resolve.service';
import { ResolveAgentService } from '../routing-core/resolve-agent.service';
import { RoutingCacheService } from '../routing-core/routing-cache.service';
import { RoutingModule } from '../routing.module';
import { WorkflowController } from './workflow.controller';
import { WorkflowModule } from './workflow.module';
import { WorkflowRunService } from './workflow-run.service';
import { WorkflowService } from './workflow.service';

const paramTypes = (target: object): unknown[] =>
  Reflect.getMetadata('design:paramtypes', target) as unknown[];

/**
 * Unit specs build these classes by hand, so nothing else notices a provider
 * that Nest cannot inject. These checks guard the real module graph.
 */
describe('workflow wiring', () => {
  it('exports the workflow services for the proxy and the REST controller', () => {
    expect(Reflect.getMetadata('providers', WorkflowModule)).toEqual(
      expect.arrayContaining([WorkflowService, WorkflowRunService]),
    );
    expect(Reflect.getMetadata('exports', WorkflowModule)).toEqual(
      expect.arrayContaining([WorkflowService, WorkflowRunService]),
    );
  });

  it('provides and exports the runtime from the proxy module', () => {
    expect(Reflect.getMetadata('imports', ProxyModule)).toContain(WorkflowModule);
    expect(Reflect.getMetadata('providers', ProxyModule)).toContain(WorkflowRuntimeService);
    expect(Reflect.getMetadata('exports', ProxyModule)).toContain(WorkflowRuntimeService);
  });

  it('registers the REST controller where its dependencies are visible', () => {
    expect(Reflect.getMetadata('controllers', RoutingModule)).toContain(WorkflowController);
    expect(Reflect.getMetadata('imports', RoutingModule)).toEqual(
      expect.arrayContaining([WorkflowModule, ProxyModule]),
    );
  });

  it('declares injectable constructor types for every workflow class', () => {
    expect(paramTypes(WorkflowService).slice(1)).toEqual([
      RoutingCacheService,
      ModelDiscoveryService,
    ]);
    expect(paramTypes(WorkflowRuntimeService)).toEqual([
      WorkflowService,
      WorkflowRunService,
      ProxyFallbackService,
    ]);
    expect(paramTypes(WorkflowController)).toEqual([
      WorkflowService,
      WorkflowRunService,
      WorkflowRuntimeService,
      ResolveAgentService,
      ResolveService,
    ]);
    const proxyParams = paramTypes(ProxyService);
    expect(proxyParams[proxyParams.length - 1]).toBe(WorkflowRuntimeService);
  });
});
