import { QueryRunner } from 'typeorm';
import { CreateAgentWorkflows1803300000000 } from './1803300000000-CreateAgentWorkflows';

function fakeRunner(): { runner: QueryRunner; queries: string[] } {
  const queries: string[] = [];
  const runner = {
    query: async (sql: string) => {
      queries.push(sql);
    },
  } as unknown as QueryRunner;
  return { runner, queries };
}

describe('CreateAgentWorkflows1803300000000', () => {
  it('up creates the workflow table, the run history and its index', async () => {
    const { runner, queries } = fakeRunner();
    await new CreateAgentWorkflows1803300000000().up(runner);
    const sql = queries.join(' ');

    expect(sql).toContain('CREATE TABLE IF NOT EXISTS "agent_workflows"');
    expect(sql).toContain('CONSTRAINT "PK_agent_workflows" PRIMARY KEY ("agent_id")');
    expect(sql).toContain('"enabled" boolean NOT NULL DEFAULT false');
    expect(sql).toContain('"definition" jsonb NOT NULL');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS "workflow_runs"');
    expect(sql).toContain('"request_id" character varying,');
    expect(sql).toContain('"result" jsonb NOT NULL');
    expect(sql).not.toMatch(/WITH TIME ZONE/i);
    expect(queries).toContain(
      `CREATE INDEX IF NOT EXISTS "IDX_workflow_runs_agent_created_at" ON "workflow_runs" ("agent_id", "created_at")`,
    );
  });

  it('down drops both tables', async () => {
    const { runner, queries } = fakeRunner();
    await new CreateAgentWorkflows1803300000000().down(runner);
    expect(queries).toEqual([
      `DROP TABLE IF EXISTS "workflow_runs"`,
      `DROP TABLE IF EXISTS "agent_workflows"`,
    ]);
  });
});
