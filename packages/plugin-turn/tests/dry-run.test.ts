import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import { createWorldPlugin, type WorldService, type WorldState } from '@bestrp/plugin-world';
import { createBranchesPlugin } from '@bestrp/plugin-branches';
import { createModelsPlugin, type ModelService } from '@bestrp/plugin-models';
import { createContextPlugin } from '@bestrp/plugin-context';
import { createTurnPlugin, diagnoseDryTurns, type TurnService } from '../src/index';

const runtimes: EngineRuntime[] = [];

function jsonReply(text: string): Response {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content: text }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 200, completion_tokens: 80 },
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function makeWorld(): WorldState {
  return {
    schemaVersion: 1,
    worldId: 'port-city',
    playerActorId: 'hero',
    clock: { day: 1, hour: 19, minute: 30 },
    locations: {
      pier: { id: 'pier', name: 'Причал', description: 'Пирс', connections: ['tavern'] },
      tavern: { id: 'tavern', name: 'Таверна', description: 'Зал', connections: ['pier'] },
    },
    actors: {
      hero: {
        id: 'hero',
        name: 'Герой',
        locationId: 'pier',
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

async function bootHarness(fetchImpl: typeof fetch, withWriterKey = true) {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);
  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.register(createWorldPlugin());
  await runtime.register(createBranchesPlugin());
  await runtime.register(createModelsPlugin({ fetchImpl }));
  await runtime.register(createContextPlugin());
  await runtime.register(createTurnPlugin());
  await runtime.start();

  const db = runtime.ctx.reflect.get('db', false) as DbService;
  const world = runtime.ctx.reflect.get('world', false) as WorldService;
  const models = runtime.ctx.reflect.get('models', false) as ModelService;
  const turn = runtime.ctx.reflect.get('turn', false) as TurnService;

  if (withWriterKey) {
    models.configureSlot('writer', {
      baseUrl: 'https://api.test/v1',
      apiKey: 'sk-writer',
      model: 'writer-pro',
    });
  }

  const story = db.createStory({ title: 'Портовый город' });
  const main = db.getMainBranch(story.id)!;
  world.initWorld(story.id, main.id, makeWorld());

  return { db, world, turn, story, main };
}

afterEach(async () => {
  while (runtimes.length > 0) await runtimes.pop()!.stop();
});

describe('Пульс: сухой прогон (09-PLAN 2.3)', () => {
  test('два хода без записи в историю и без правки мира', async () => {
    let call = 0;
    const fakeFetch: typeof fetch = (async () => {
      call++;
      return jsonReply(
        call === 1
          ? 'Туман лизал доски причала, и Мария сказала: «Не стой на ветру, замёрзнешь».'
          : 'Мария пододвинула кружку и добавила: «За ночь всякое бывает — держи ухо востро».',
      );
    }) as unknown as typeof fetch;

    const { db, world, turn, story, main } = await bootHarness(fakeFetch);

    const worldBefore = JSON.stringify(world.getWorldState(story.id, main.id));
    const eventsBefore = db.listEvents(story.id, main.id).length;

    const res = await turn.dryRun({
      storyId: story.id,
      branchId: main.id,
      actions: ['Осматриваюсь на причале', 'Заговариваю с Марией'],
      systemMain: 'Пиши по-русски.',
    });

    expect(res.ok).toBe(true);
    expect(res.turns).toHaveLength(2);
    expect(res.turns[0]!.text).toContain('Мария');
    expect(res.turns[1]!.text).toContain('кружку');

    // История не выросла ни на событие, мир тот же
    expect(db.listEvents(story.id, main.id).length).toBe(eventsBefore);
    expect(JSON.stringify(world.getWorldState(story.id, main.id))).toBe(worldBefore);
  });

  test('без подключённой модели честно отказывается', async () => {
    const fakeFetch: typeof fetch = (async () => jsonReply('текст')) as unknown as typeof fetch;
    const { turn, story, main } = await bootHarness(fakeFetch, false);

    const res = await turn.dryRun({
      storyId: story.id,
      branchId: main.id,
      actions: ['Иду в таверну'],
    });

    expect(res.ok).toBe(false);
    expect(res.reason).toBe('no_model');
    expect(res.turns).toHaveLength(0);
  });

  test('замечания: пусто, повтор, никто не говорит', () => {
    expect(diagnoseDryTurns([])).toEqual(['Ходов нет — проверять нечего.']);

    const empty = diagnoseDryTurns([
      { action: 'a', text: '' },
      { action: 'b', text: 'коротко' },
    ]);
    expect(empty.join(' ')).toContain('Пусто');
    expect(empty.join(' ')).toContain('промолчал');

    const repeat = diagnoseDryTurns([
      { action: 'a', text: 'Мария подняла взгляд от книги и долго молчала, глядя на дверь.' },
      { action: 'b', text: 'Мария подняла взгляд от книги и тихо вздохнула, отставляя кружку.' },
    ]);
    expect(repeat.join(' ')).toContain('повторяется');
    expect(repeat.join(' ')).toContain('никто не говорит');

    const fine = diagnoseDryTurns([
      {
        action: 'a',
        text: 'Ветер гнал туман вдоль причала, фонари качались, а Мария сказала: «Не стой на ветру, замёрзнешь».',
      },
      {
        action: 'b',
        text: 'Хозяйка пододвинула кружку и добавила тихо: «За ночь всякое бывает, держи ухо востро и не верь складам».',
      },
    ]);
    expect(fine.join(' ')).toContain('Ходы не пустые');
  });
});
