import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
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
  const db = runtime.ctx.reflect.get('db', false) as DbService;
  return { runtime, db, baseUrl: server.getUrl() };
}

function chronicleEvent(summary: string, visibility: 'direct' | 'report' | 'hidden') {
  return {
    id: crypto.randomUUID(),
    atClock: { day: 1, hour: 20, minute: 0 },
    totalMinutes: 0,
    kind: 'movement' as const,
    actorIds: ['maria'],
    visibility,
    summary,
    surfacedToPlayer: false,
  };
}

afterEach(async () => {
  while (runtimes.length > 0) await runtimes.pop()!.stop();
});

describe('Продолжить с места (09-PLAN 1.4)', () => {
  test('в bootstrap видно, где остановились: место, время, пустая лента', async () => {
    const { baseUrl } = await bootServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;

    expect(boot.continuePoint).toBeTruthy();
    expect(typeof boot.continuePoint.locationName).toBe('string');
    expect(boot.continuePoint.clock.day).toBeGreaterThanOrEqual(1);
    // Ходов ещё не было — нечего показывать как «последнюю строку».
    expect(boot.continuePoint.lastLine === null || typeof boot.continuePoint.lastLine === 'string').toBe(true);
    expect(boot.continuePoint.digest).toEqual([]);
    expect(boot.continuePoint.hasNews).toBe(false);
  });

  test('события без игрока показаны, скрытое — нет', async () => {
    const { db, baseUrl } = await bootServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;

    const headSeq = db.listEvents(boot.story.id, boot.activeBranchId).at(-1)?.seq ?? 0;
    db.setPluginData({
      pluginId: 'simulation',
      storyId: boot.story.id,
      branchId: boot.activeBranchId,
      key: 'state',
      seq: headSeq + 1,
      value: {
        initialized: true,
        profiles: {},
        goals: [],
        rumors: [],
        totalTicksRun: 0,
        chronicle: [
          chronicleEvent('Мария прошла к причалу', 'report'),
          chronicleEvent('СЕКРЕТ: письмо спрятано', 'hidden'),
          chronicleEvent('Гром встал у ворот', 'direct'),
        ],
      },
    });

    const after = (await (
      await fetch(`${baseUrl}/api/bootstrap?storyId=${boot.story.id}&branchId=${boot.activeBranchId}`)
    ).json()) as any;

    expect(after.continuePoint.hasNews).toBe(true);
    expect(after.continuePoint.digest).toHaveLength(2);
    expect(after.continuePoint.digest.join('\n')).not.toContain('СЕКРЕТ');
  });

  test('после хода новости считаются увиденными, а ход становится «последней строкой»', async () => {
    const { db, baseUrl } = await bootServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;
    const storyId = boot.story.id as string;
    const branchId = boot.activeBranchId as string;

    // Кладём хронику «поверх» живого состояния: seq = следующий за последним событием,
    // иначе живая симуляция перезапишет её своим состоянием.
    const headSeq = db.listEvents(storyId, branchId).at(-1)?.seq ?? 0;
    db.setPluginData({
      pluginId: 'simulation',
      storyId,
      branchId,
      key: 'state',
      seq: headSeq + 1,
      value: {
        initialized: true,
        profiles: {},
        goals: [],
        rumors: [],
        totalTicksRun: 0,
        chronicle: [chronicleEvent('Мария прошла к причалу', 'report')],
      },
    });

    const streamRes = await fetch(`${baseUrl}/api/stories/${storyId}/turn/stream`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ branchId, action: 'Осматриваюсь на причале' }),
    });
    expect(streamRes.status).toBe(200);
    await streamRes.text();

    const after = (await (
      await fetch(`${baseUrl}/api/bootstrap?storyId=${storyId}&branchId=${branchId}`)
    ).json()) as any;

    expect(after.continuePoint.hasNews).toBe(false);
    expect(after.continuePoint.digest).toEqual([]);
    expect(after.continuePoint.lastLine).toBeTruthy();
    expect(typeof after.continuePoint.lastTurnSeq).toBe('number');
  });
});
