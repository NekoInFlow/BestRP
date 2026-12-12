import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin } from '@bestrp/plugin-db';
import { createWorldPlugin } from '@bestrp/plugin-world';
import { createBranchesPlugin } from '@bestrp/plugin-branches';
import { createModelsPlugin } from '@bestrp/plugin-models';
import { createContextPlugin } from '@bestrp/plugin-context';
import { createLorebookPlugin } from '@bestrp/plugin-lorebook';
import { createCardsPlugin } from '@bestrp/plugin-cards';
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
  await runtime.register(createCardsPlugin());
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

describe('Карточка жителя через API (09-PLAN 3.1)', () => {
  test('сохранённая карточка видна в bootstrap, без тайны в промпте', async () => {
    const { baseUrl } = await bootServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;
    const storyId = boot.story.id as string;
    const branchId = boot.activeBranchId as string;

    const actorId = Object.keys(boot.worldState.actors).find(
      (id) => !boot.worldState.actors[id].isPlayer,
    )!;
    expect(actorId).toBeTruthy();

    const res = await fetch(`${baseUrl}/api/stories/${storyId}/people/sheets`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        branchId,
        sheet: {
          actorId,
          name: boot.worldState.actors[actorId].name,
          appearance: 'Тёмный фартук.',
          character: 'Считает всё.',
          speechTags: ['коротко', 'с иронией'],
          speechExamples: ['Не стой на ветру.'],
          goal: 'Не отдать ключ',
          fear: 'Что сын вернётся',
          secret: 'Прячет списки взяток',
        },
      }),
    });
    const body = (await res.json()) as any;

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.sheet.actorId).toBe(actorId);
    expect(body.sheet.speechTags).toEqual(['коротко', 'с иронией']);
    expect(Array.isArray(body.bootstrap.peopleSheets)).toBe(true);
    expect(body.bootstrap.peopleSheets[0].goal).toBe('Не отдать ключ');
  });

  test('несуществующий житель — понятный отказ', async () => {
    const { baseUrl } = await bootServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;

    const res = await fetch(`${baseUrl}/api/stories/${boot.story.id}/people/sheets`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ branchId: boot.activeBranchId, sheet: { actorId: 'ghost', name: 'Призрак' } }),
    });

    expect(res.status).toBe(400);
    expect(((await res.json()) as any).error).toContain('жителя');
  });
});
