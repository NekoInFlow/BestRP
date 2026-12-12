import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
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

  const db = runtime.ctx.reflect.get('db', false) as DbService;
  const server = runtime.ctx.reflect.get('server', false) as ServerService;
  return { db, baseUrl: server.getUrl() };
}

afterEach(async () => {
  while (runtimes.length > 0) await runtimes.pop()!.stop();
});

describe('Паспорт персонажа (09-PLAN 3.5)', () => {
  test('отношение, цель, страх и «что знает» — только своё', async () => {
    const { db, baseUrl } = await bootServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;
    const storyId = boot.story.id as string;
    const branchId = boot.activeBranchId as string;

    const truth = db.addFact({
      storyId,
      branchId,
      content: 'Ключ от складов лежит у Марии',
      factType: 'world',
      trustLevel: 'canon',
      isPublic: false,
    });
    db.addFact({
      storyId,
      branchId,
      content: 'Пошлина в порту выросла вдвое',
      factType: 'world',
      trustLevel: 'canon',
      isPublic: true,
    });
    // Мария знает про ключ, стражник — нет.
    db.setFactKnowledge({
      storyId,
      branchId,
      factId: truth.id,
      holderId: 'maria',
      epistemicState: 'knows',
      sourceHolder: 'hero',
    });

    await fetch(`${baseUrl}/api/stories/${storyId}/people/sheets`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        branchId,
        sheet: {
          actorId: 'maria',
          name: boot.worldState.actors.maria.name,
          speechTags: ['коротко'],
          speechExamples: [],
          goal: 'Не отдать ключ Вельду',
          fear: 'Что сын вернётся в порт',
          secret: 'Прячет списки взяток за бочкой',
        },
      }),
    });

    const mariaRes = await fetch(
      `${baseUrl}/api/stories/${storyId}/people/maria/passport?branchId=${branchId}`,
    );
    const maria = ((await mariaRes.json()) as any).passport;

    expect(mariaRes.status).toBe(200);
    expect(maria.name).toBe('Мария');
    expect(maria.goal).toBe('Не отдать ключ Вельду');
    expect(maria.fear).toBe('Что сын вернётся в порт');
    expect(maria.actorToPlayer.trust).toBe(5);

    const mariaText = maria.knows.map((k: any) => k.content).join(' | ');
    expect(mariaText).toContain('Ключ от складов лежит у Марии');
    expect(mariaText).toContain('Пошлина в порту выросла вдвое');
    // Тайна — отдельным полем, а не строкой среди «знает»
    expect(mariaText).not.toContain('Прячет списки взяток');

    const guardRes = await fetch(
      `${baseUrl}/api/stories/${storyId}/people/guard/passport?branchId=${branchId}`,
    );
    const guard = ((await guardRes.json()) as any).passport;
    const guardText = guard.knows.map((k: any) => k.content).join(' | ');

    expect(guardText).not.toContain('Ключ от складов лежит у Марии');
    expect(guardText).toContain('Пошлина в порту выросла вдвое');
  });

  test('неизвестный житель — 404, герой тоже открывается', async () => {
    const { baseUrl } = await bootServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;

    const missing = await fetch(`${baseUrl}/api/stories/${boot.story.id}/people/ghost/passport`);
    expect(missing.status).toBe(404);

    const hero = await fetch(`${baseUrl}/api/stories/${boot.story.id}/people/hero/passport`);
    const passport = ((await hero.json()) as any).passport;
    expect(hero.status).toBe(200);
    expect(passport.isPlayer).toBe(true);
    expect(passport.name).toBe('Герой');
    expect(passport.locationName).toBeTruthy();
  });

  test('паспорт без карточки не врёт про цель и тайну', async () => {
    const { baseUrl } = await bootServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;

    const res = await fetch(`${baseUrl}/api/stories/${boot.story.id}/people/veld/passport`);
    const passport = ((await res.json()) as any).passport;

    expect(passport.hasSheet).toBe(false);
    expect(passport.goal).toBe('');
    expect(passport.secret).toBe('');
    expect(passport.speechTags).toEqual([]);
  });
});
