import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin } from '@bestrp/plugin-db';
import { createWorldPlugin } from '@bestrp/plugin-world';
import { createBranchesPlugin } from '@bestrp/plugin-branches';
import { createModelsPlugin } from '@bestrp/plugin-models';
import { createContextPlugin } from '@bestrp/plugin-context';
import { createLorebookPlugin } from '@bestrp/plugin-lorebook';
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
  await runtime.register(createLorebookPlugin());
  await runtime.register(
    createServerPlugin({ port: 0, host: '127.0.0.1', getPluginRecords: () => runtime.getPlugins() }),
  );
  await runtime.start();

  const server = runtime.ctx.reflect.get('server', false) as ServerService;
  return { baseUrl: server.getUrl() };
}

async function applyBrick(baseUrl: string, storyId: string, branchId: string, brickId: string) {
  const res = await fetch(`${baseUrl}/api/stories/${storyId}/bricks`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ brickId, branchId }),
  });
  return { status: res.status, body: (await res.json()) as any };
}

afterEach(async () => {
  while (runtimes.length > 0) await runtimes.pop()!.stop();
});

describe('Кирпичи и пресеты (09-PLAN 2.6)', () => {
  test('в bootstrap есть готовые куски всех четырёх видов', async () => {
    const { baseUrl } = await bootServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;

    expect(Array.isArray(boot.bricks)).toBe(true);
    expect(boot.bricks.length).toBeGreaterThanOrEqual(8);

    const kinds = new Set(boot.bricks.map((b: any) => b.kind));
    expect(kinds.has('place')).toBe(true);
    expect(kinds.has('person')).toBe(true);
    expect(kinds.has('secret')).toBe(true);
    expect(kinds.has('law')).toBe(true);

    for (const brick of boot.bricks) {
      expect(typeof brick.title).toBe('string');
      expect(typeof brick.kindLabel).toBe('string');
    }
  });

  test('шесть кирпичей собирают мир за пять минут', async () => {
    const { baseUrl } = await bootServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;
    const storyId = boot.story.id as string;
    const branchId = boot.activeBranchId as string;

    const placesBefore = Object.keys(boot.worldState.locations).length;
    const actorsBefore = Object.keys(boot.worldState.actors).length;
    const factsBefore = boot.facts.length;

    for (const brickId of [
      'fish_market',
      'lighthouse',
      'old_fisher',
      'market_woman',
      'night_boxes',
      'no_magic',
    ]) {
      const { status, body } = await applyBrick(baseUrl, storyId, branchId, brickId);
      expect(status).toBe(200);
      expect(body.ok).toBe(true);
    }

    const after = (await (
      await fetch(`${baseUrl}/api/bootstrap?storyId=${storyId}&branchId=${branchId}`)
    ).json()) as any;

    expect(Object.keys(after.worldState.locations).length).toBe(placesBefore + 2);
    expect(Object.keys(after.worldState.actors).length).toBe(actorsBefore + 2);
    expect(after.facts.length).toBe(factsBefore + 1);

    const laws = (after.loreEntries || []).filter((e: any) => e.kind === 'law');
    expect(laws).toHaveLength(1);
    expect(laws[0].constant).toBe(true);
    expect(laws[0].content).toContain('Магии');

    // Новые места соединены с миром, а не висят в пустоте
    const market = Object.values(after.worldState.locations).find(
      (l: any) => l.name === 'Рыбный рынок',
    ) as any;
    expect(market.connections.length).toBeGreaterThan(0);
  });

  test('повтор того же кирпича не ломает мир: ID получают номер', async () => {
    const { baseUrl } = await bootServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;

    const first = await applyBrick(baseUrl, boot.story.id, boot.activeBranchId, 'old_forge');
    const second = await applyBrick(baseUrl, boot.story.id, boot.activeBranchId, 'old_forge');
    expect(first.body.ok).toBe(true);
    expect(second.body.ok).toBe(true);

    const forges = Object.values(second.body.bootstrap.worldState.locations).filter(
      (l: any) => l.name === 'Старая кузня',
    );
    expect(forges).toHaveLength(2);
  });

  test('неизвестный кирпич — понятный отказ', async () => {
    const { baseUrl } = await bootServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;

    const { status, body } = await applyBrick(baseUrl, boot.story.id, boot.activeBranchId, 'nope');
    expect(status).toBe(400);
    expect(body.error).toContain('Неизвестный');
  });
});
