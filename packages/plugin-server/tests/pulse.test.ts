import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin } from '@bestrp/plugin-db';
import { createWorldPlugin } from '@bestrp/plugin-world';
import { createBranchesPlugin } from '@bestrp/plugin-branches';
import { createModelsPlugin } from '@bestrp/plugin-models';
import { createContextPlugin } from '@bestrp/plugin-context';
import { createMemoryPlugin } from '@bestrp/plugin-memory';
import { createSchedulesPlugin } from '@bestrp/plugin-schedules';
import { createSimulationPlugin } from '@bestrp/plugin-simulation';
import { createServerPlugin, type ServerService } from '../src/index';

const runtimes: EngineRuntime[] = [];

async function bootServer() {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);

  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.register(createWorldPlugin());
  await runtime.register(createBranchesPlugin());
  await runtime.register(createModelsPlugin());
  await runtime.register(createContextPlugin());
  await runtime.register(createMemoryPlugin());
  await runtime.register(createSchedulesPlugin());
  await runtime.register(createSimulationPlugin());
  await runtime.register(
    createServerPlugin({ port: 0, host: '127.0.0.1', getPluginRecords: () => runtime.getPlugins() }),
  );
  await runtime.start();

  const server = runtime.ctx.reflect.get('server', false) as ServerService;
  return { baseUrl: server.getUrl() };
}

afterEach(async () => {
  while (runtimes.length > 0) await runtimes.pop()!.stop();
});

describe('Пульс: сухой прогон через сервер (09-PLAN 2.3)', () => {
  test('без модели два хода всё равно есть, мир и история не меняются', async () => {
    const { baseUrl } = await bootServer();
    const before = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;
    const worldBefore = JSON.stringify(before.worldState);
    const turnsBefore = before.turns.length;

    const res = await fetch(`${baseUrl}/api/stories/${before.story.id}/pulse`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ branchId: before.activeBranchId }),
    });
    expect(res.status).toBe(200);

    const pulse = (await res.json()) as any;
    expect(pulse.ok).toBe(true);
    expect(pulse.mode).toBe('demo');
    expect(pulse.turns).toHaveLength(2);
    expect(pulse.turns[0].text.length).toBeGreaterThan(20);
    expect(pulse.turns[0].action.length).toBeGreaterThan(0);
    expect(pulse.worldUnchanged).toBe(true);
    expect(pulse.historyUnchanged).toBe(true);

    // И после пульса всё на месте
    const after = (await (
      await fetch(`${baseUrl}/api/bootstrap?storyId=${before.story.id}&branchId=${before.activeBranchId}`)
    ).json()) as any;
    expect(JSON.stringify(after.worldState)).toBe(worldBefore);
    expect(after.turns.length).toBe(turnsBefore);
  });

  test('свои действия вместо стандартных', async () => {
    const { baseUrl } = await bootServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;

    const res = await fetch(`${baseUrl}/api/stories/${boot.story.id}/pulse`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ actions: ['Иду к таверне', 'Открываю дверь'] }),
    });
    const pulse = (await res.json()) as any;
    expect(pulse.turns.map((t: any) => t.action)).toEqual(['Иду к таверне', 'Открываю дверь']);
    expect(pulse.worldUnchanged).toBe(true);
  });
});
