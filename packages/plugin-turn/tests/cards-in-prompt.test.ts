import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import { createWorldPlugin, type WorldService, type WorldState } from '@bestrp/plugin-world';
import { createBranchesPlugin } from '@bestrp/plugin-branches';
import { createModelsPlugin, type ModelService } from '@bestrp/plugin-models';
import { createContextPlugin } from '@bestrp/plugin-context';
import { createLorebookPlugin } from '@bestrp/plugin-lorebook';
import { createCardsPlugin, type CardsService } from '@bestrp/plugin-cards';
import { createTurnPlugin, type TurnService } from '../src/index';

const runtimes: EngineRuntime[] = [];

function makeWorld(): WorldState {
  return {
    schemaVersion: 1,
    worldId: 'port-city',
    playerActorId: 'hero',
    clock: { day: 1, hour: 20, minute: 0 },
    locations: {
      pier: { id: 'pier', name: 'Причал', description: 'Пирс', connections: ['tavern'] },
      tavern: { id: 'tavern', name: 'Таверна', description: 'Зал', connections: ['pier'] },
    },
    actors: {
      hero: {
        id: 'hero',
        name: 'Герой',
        locationId: 'tavern',
        isPlayer: true,
        description: 'Путник',
        stats: { hp: 20 },
        relationships: {},
      },
      maria: {
        id: 'maria',
        name: 'Мария',
        locationId: 'tavern',
        isPlayer: false,
        description: 'Хозяйка',
        stats: { hp: 15 },
        relationships: {},
      },
    },
    items: {},
    quests: {},
    flags: {},
  };
}

afterEach(async () => {
  while (runtimes.length > 0) await runtimes.pop()!.stop();
});

describe('Карточка жителя в промпте (09-PLAN 3.1/3.2)', () => {
  test('манера, цель и страх рядом, тайна — нет', async () => {
    const captured: any[] = [];

    const fakeFetch: typeof fetch = (async (_url: unknown, init?: RequestInit) => {
      captured.push(JSON.parse(String(init?.body)));
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'Мария подняла взгляд: «Не стой на ветру».' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 200, completion_tokens: 40 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const runtime = new EngineRuntime();
    runtimes.push(runtime);
    await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
    await runtime.register(createWorldPlugin());
    await runtime.register(createBranchesPlugin());
    await runtime.register(createModelsPlugin({ fetchImpl: fakeFetch }));
    await runtime.register(createContextPlugin());
    await runtime.register(createLorebookPlugin());
    await runtime.register(createCardsPlugin());
    await runtime.register(createTurnPlugin());
    await runtime.start();

    const db = runtime.ctx.reflect.get('db', false) as DbService;
    const world = runtime.ctx.reflect.get('world', false) as WorldService;
    const models = runtime.ctx.reflect.get('models', false) as ModelService;
    const cards = runtime.ctx.reflect.get('cards', false) as CardsService;
    const turn = runtime.ctx.reflect.get('turn', false) as TurnService;

    models.configureSlot('writer', {
      baseUrl: 'https://api.test/v1',
      apiKey: 'sk-writer',
      model: 'writer-pro',
    });

    const story = db.createStory({ title: 'Порт' });
    const main = db.getMainBranch(story.id)!;
    world.initWorld(story.id, main.id, makeWorld());

    cards.saveSheet(story.id, main.id, {
      actorId: 'maria',
      name: 'Мария',
      appearance: 'Тёмный фартук.',
      character: 'Считает всё.',
      speechTags: ['коротко', 'с иронией'],
      speechExamples: ['Не стой на ветру.'],
      goal: 'Не отдать ключ Вельду',
      fear: 'Что сын вернётся',
      secret: 'Прячет списки взяток за бочкой',
    });

    const res = await turn.executeTurn({
      storyId: story.id,
      branchId: main.id,
      action: 'Здороваюсь с Марией',
      systemMain: 'Пиши по-русски.',
    });
    await res.workerPromise;

    const promptText = captured
      .flatMap((body) => (body.messages ?? []).map((m: any) => String(m.content)))
      .join('\n');

    expect(promptText).toContain('манера речи: коротко, с иронией');
    expect(promptText).toContain('цель в сцене: Не отдать ключ Вельду');
    expect(promptText).toContain('Не стой на ветру');
    expect(promptText).not.toContain('списки взяток');
  });
});
