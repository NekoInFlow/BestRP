import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import {
  buildStateProjection,
  createWorldPlugin,
  validateAndApplyEvent,
  validateOpeningScene,
  validateWorldState,
  type WorldService,
  type WorldState,
} from '../src/index';

const runtimes: EngineRuntime[] = [];

function baseState(): WorldState {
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
        locationId: 'pier',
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

const goodOpening = {
  locationId: 'pier',
  clock: { day: 1, hour: 19, minute: 30 },
  presentActorIds: ['maria'],
  hooks: ['Кому доверить ключ?', 'Ночью придёт шхуна без огней.'],
  firstLine: 'Вечерний ветер гонит туман вдоль причала.',
};

afterEach(async () => {
  while (runtimes.length > 0) await runtimes.pop()!.stop();
});

describe('Стартовая сцена как объект мира (09-PLAN 2.2)', () => {
  test('сцена хранится в мире, проходит проверку и видна в проекции', () => {
    const state = baseState();
    const res = validateAndApplyEvent(
      state,
      { kind: 'set_opening', ...goodOpening, reason: 'Мир начинается на причале' },
      'director',
    );
    expect(res.ok).toBe(true);
    expect(validateWorldState(state)).toEqual([]);

    const projection = buildStateProjection(state, 'hero');
    expect(projection.opening?.locationId).toBe('pier');
    expect(projection.opening?.hooks).toHaveLength(2);
    expect(projection.opening?.presentActorIds).toEqual(['maria']);
  });

  test('сцена из начального состояния мира тоже принимается', () => {
    const state: WorldState = { ...baseState(), opening: { ...goodOpening } };
    expect(validateWorldState(state)).toEqual([]);
  });

  test('кривая сцена отклоняется с понятной причиной', () => {
    const state = baseState();
    const cases: Array<{ patch: Record<string, unknown>; expectInError: string }> = [
      { patch: { locationId: 'nowhere' }, expectInError: 'nowhere' },
      { patch: { clock: { day: 0, hour: 19, minute: 30 } }, expectInError: 'clock' },
      { patch: { presentActorIds: ['ghost'] }, expectInError: 'ghost' },
      { patch: { hooks: [] }, expectInError: '1..3 hooks' },
      {
        patch: {
          hooks: ['a', 'b', 'c', 'd'],
        },
        expectInError: '1..3 hooks',
      },
      { patch: { hooks: ['   '] }, expectInError: 'non-empty' },
      { patch: { firstLine: '   ' }, expectInError: 'firstLine' },
      { patch: { firstLine: 'x'.repeat(2001) }, expectInError: 'firstLine' },
    ];

    for (const { patch, expectInError } of cases) {
      const res = validateOpeningScene(state, { ...goodOpening, ...patch });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error).toContain(expectInError);
    }

    // Сцена не появляется в мире от неудачных попыток
    expect(validateAndApplyEvent(state, { kind: 'set_opening', ...goodOpening, hooks: [], reason: 'x' }, 'director').ok).toBe(false);
    expect(state.opening).toBeUndefined();
  });

  test('сцену можно переписать через журнал, повтор не засоряет историю', async () => {
    const runtime = new EngineRuntime();
    runtimes.push(runtime);
    await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
    await runtime.register(createWorldPlugin());
    await runtime.start();

    const db = runtime.ctx.reflect.get('db', false) as DbService;
    const world = runtime.ctx.reflect.get('world', false) as WorldService;
    const story = db.createStory({ title: 'Порт' });
    const main = db.getMainBranch(story.id)!;
    world.initWorld(story.id, main.id, baseState());

    const first = await world.proposeAndApply({
      storyId: story.id,
      branchId: main.id,
      source: 'director',
      mode: 'strict',
      events: [{ kind: 'set_opening', ...goodOpening, reason: 'Старт на причале' }],
    });
    expect(first.appliedEvents).toHaveLength(1);

    // Тот же самый запрос — не новое событие, а пустышка
    const repeat = await world.proposeAndApply({
      storyId: story.id,
      branchId: main.id,
      source: 'director',
      mode: 'strict',
      events: [{ kind: 'set_opening', ...goodOpening, reason: 'Старт на причале' }],
    });
    expect(repeat.appliedEvents).toHaveLength(0);

    const rewritten = await world.proposeAndApply({
      storyId: story.id,
      branchId: main.id,
      source: 'director',
      mode: 'strict',
      events: [
        {
          kind: 'set_opening',
          ...goodOpening,
          locationId: 'tavern',
          firstLine: 'Тяжёлая дверь таверны закрылась за спиной.',
          reason: 'Старт перенесли в таверну',
        },
      ],
    });
    expect(rewritten.appliedEvents).toHaveLength(1);

    // Перечитывание журнала восстанавливает последнюю сцену
    const reloaded = world.getWorldState(story.id, main.id);
    expect(reloaded.opening?.locationId).toBe('tavern');
    expect(validateWorldState(reloaded)).toEqual([]);
  });
});
