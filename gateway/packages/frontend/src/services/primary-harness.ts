import { createSignal } from 'solid-js';
import { agentPath } from './routing.js';
import { createAgent, getAgents } from './api/agents.js';

/**
 * This dashboard serves one harness: Private Mo. Every page applies to it.
 *
 * The harness is the one named by VITE_HARNESS_NAME, else the first harness of
 * the account. An account with no harness gets one named `private-mo`, so a
 * fresh install lands straight on a working dashboard.
 */
export const DEFAULT_HARNESS_NAME = 'private-mo';
export const HARNESS_LABEL = 'Private Mo';

interface AgentsList {
  agents: { agent_name: string }[];
}

const [harness, setHarness] = createSignal<string | null>(null);
let pending: Promise<string> | null = null;

/** The harness name once resolved, null before. */
export function primaryHarness(): string | null {
  return harness();
}

/** Resolves the harness once per page load, creating it when the account has none. */
export function resolvePrimaryHarness(): Promise<string> {
  if (harness()) return Promise.resolve(harness()!);
  pending ??= (async () => {
    const configured = import.meta.env.VITE_HARNESS_NAME as string | undefined;
    const { agents } = (await getAgents()) as AgentsList;
    const names = agents.map((a) => a.agent_name);
    let name = configured && names.includes(configured) ? configured : names[0];
    if (!name) {
      const created = await createAgent({ name: configured || DEFAULT_HARNESS_NAME });
      name = created!.agent.name;
    }
    setHarness(name);
    return name;
  })().finally(() => {
    pending = null;
  });
  return pending;
}

/** Path to a section of the harness, e.g. harnessPath('/routing'). */
export function harnessPath(sub: string): string {
  return agentPath(harness(), sub);
}

/** Test hook. */
export function resetPrimaryHarness(): void {
  setHarness(null);
  pending = null;
}
