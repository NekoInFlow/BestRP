import { describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin } from '@bestrp/plugin-db';
import { createWorldPlugin, type WorldState } from '@bestrp/plugin-world';
import { createBranchesPlugin } from '@bestrp/plugin-branches';
import {
  createSchedulesPlugin,
  parseActionCall,
  parseWhen,
  findLocationPath,
  resolveLocationByNameOrId,
} from '../index';

function buildLinearPortWorld(): WorldState {
  return {
    schemaVersion: 1,
    worldId: 'test-port',
    playerActorId: 'hero',
    clock: { day: 1, hour: 12, minute: 0 },
    locations: {
      pier: { id: 'pier', name: 'Причал', description: 'Пирс', connections: ['tavern'] },
      tavern: { id: 'tavern', name: 'Таверна «Три короны»', description: 'Зал', connections: ['pier', 'gate'] },
      gate: { id: 'gate', name: 'Северные ворота', description: 'Арка', connections: ['tavern', 'citadel'] },
      citadel: { id: 'citadel', name: 'Закрытая цитадель', description: 'Крепость', connections: ['gate'] },
      island: { id: 'island', name: 'Изолированный остров', description: 'Без дорог', connections: [] },
    },
    actors: {
      hero: { id: 'hero', name: 'Герой', locationId: 'pier', isPlayer: true, description: 'Игрок', stats: {}, relationships: {} },
      veld: { id: 'veld', name: 'Советник Вельд', locationId: 'citadel', isPlayer: false, description: 'Чиновник', stats: {}, relationships: {} },
      maria: { id: 'maria', name: 'Мария', locationId: 'tavern', isPlayer: false, description: 'Хозяйка', stats: {}, relationships: {} },
    },
    items: {},
    quests: {},
    flags: {},
  };
}

describe('plugin:schedules — парсер русского времени и действий (Chasm §2–3)', () => {
  test('понимает русские и английские выражения времени без вшитого английского', () => {
    const now = { day: 1, hour: 12, minute: 30 };

    expect(parseWhen('через час', now)?.clock).toEqual({ day: 1, hour: 13, minute: 30 });
    expect(parseWhen('через 2 часа', now)?.clock).toEqual({ day: 1, hour: 14, minute: 30 });
    expect(parseWhen('через полчаса', now)?.clock).toEqual({ day: 1, hour: 13, minute: 0 });
    expect(parseWhen('in an hour', now)?.clock).toEqual({ day: 1, hour: 13, minute: 30 });

    expect(parseWhen('вечером', now)?.clock).toEqual({ day: 1, hour: 19, minute: 0 });
    expect(parseWhen('завтра утром', now)?.clock).toEqual({ day: 2, hour: 8, minute: 0 });
    expect(parseWhen('в полночь', now)?.clock).toEqual({ day: 2, hour: 0, minute: 0 });
    expect(parseWhen('в 7 вечера', now)?.clock).toEqual({ day: 1, hour: 19, minute: 0 });
    expect(parseWhen('3:00PM', now)?.clock).toEqual({ day: 1, hour: 15, minute: 0 });

    // Прошедшее время сегодня -> переносится на завтра
    expect(parseWhen('утром', now)?.clock).toEqual({ day: 2, hour: 8, minute: 0 });
    expect(parseWhen('09:00', now)?.clock).toEqual({ day: 2, hour: 9, minute: 0 });

    // Защита от ловушки Chasm §3.2: текущее время считается «сейчас», не завтра!
    expect(parseWhen('12:30pm', now)?.clock).toEqual({ day: 1, hour: 12, minute: 30 });
    expect(parseWhen('прямо сейчас', now)?.clock).toEqual({ day: 1, hour: 12, minute: 30 });
  });

  test('разбирает вызов действия с синонимами ключей и русскими аргументами', () => {
    expect(parseActionCall('travel(to="Таверна «Три короны»", at="вечером")')).toEqual({
      name: 'travel',
      to: 'Таверна «Три короны»',
      at: 'вечером',
      raw: 'travel(to="Таверна «Три короны»", at="вечером")',
    });

    expect(parseActionCall("meet(who='Мария', dest=Причал, when='через час')")).toEqual({
      name: 'meet',
      target: 'Мария',
      to: 'Причал',
      at: 'через час',
      raw: "meet(who='Мария', dest=Причал, when='через час')",
    });

    expect(parseActionCall('travel("Северные ворота")')).toEqual({
      name: 'travel',
      to: 'Северные ворота',
      raw: 'travel("Северные ворота")',
    });
  });

  test('находит кратчайший путь по графу и резолвит русские названия локаций', () => {
    const world = buildLinearPortWorld();
    expect(findLocationPath(world.locations, 'citadel', 'pier')).toEqual(['gate', 'tavern', 'pier']);
    expect(findLocationPath(world.locations, 'citadel', 'island')).toBeNull();
    expect(resolveLocationByNameOrId(world.locations, 'таверна')?.id).toBe('tavern');
    expect(resolveLocationByNameOrId(world.locations, 'ворота')?.id).toBe('gate');
  });
});

describe('plugin:schedules — пошаговое движение, распорядок и изоляция веток', () => {
  test('перемещает NPC пошагово по графу (можно перехватить в пути!) и соблюдает ветки', async () => {
    const runtime = new EngineRuntime();
    await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
    await runtime.register(createWorldPlugin());
    await runtime.register(createBranchesPlugin());
    await runtime.register(createSchedulesPlugin());
    await runtime.start();

    const db = runtime.ctx.reflect.get('db', false)!;
    const world = runtime.ctx.reflect.get('world', false)!;
    const branches = runtime.ctx.reflect.get('branches', false)!;
    const schedules = runtime.ctx.reflect.get('schedules', false)!;

    const story = db.createStory({ title: 'Тест расписаний' });
    const main = db.getMainBranch(story.id)!;
    world.initWorld(story.id, main.id, buildLinearPortWorld());

    // Создаём ветку B до назначения задачи
    const branchB = branches.forkBranch({
      storyId: story.id,
      fromBranchId: main.id,
      atSeq: db.getBranch(main.id)!.headSeq,
      name: 'Ветка B',
    });

    // В main даём Вельду задачу дойти из citadel -> pier (3 перехода) «сейчас»
    schedules.scheduleTask(story.id, main.id, {
      actorId: 'veld',
      action: 'travel',
      targetLocationQuery: 'Причал',
      whenText: 'сейчас',
      label: 'проверить груз на причале',
    });

    // Через 60 минут (30 мин/переход -> 2 шага): Вельд должен оказаться в таверне (перехват в пути!)
    const step1 = await schedules.stepUntil(story.id, main.id, { day: 1, hour: 13, minute: 0 }, { elapsedMinutes: 60 });
    expect(step1.moves.length).toBe(2);
    expect(step1.completedTasks.length).toBe(0);
    expect(world.getWorldState(story.id, main.id).actors.veld?.locationId).toBe('tavern');

    // Ещё через 30 минут: Вельд прибывает на причал, задача закрыта
    const step2 = await schedules.stepUntil(story.id, main.id, { day: 1, hour: 13, minute: 30 }, { elapsedMinutes: 30 });
    expect(step2.moves.length).toBe(1);
    expect(step2.completedTasks.length).toBe(1);
    expect(world.getWorldState(story.id, main.id).actors.veld?.locationId).toBe('pier');

    // Ветка B полностью изолирована: Вельд всё ещё в цитадели и у него 0 задач!
    expect(world.getWorldState(story.id, branchB.id).actors.veld?.locationId).toBe('citadel');
    expect(schedules.listTasks(story.id, branchB.id).length).toBe(0);

    // Суточный распорядок Марии в ветке B: утром на причале, вечером в таверне
    schedules.setRoutine(story.id, branchB.id, 'maria', [
      { startHour: 8, locationId: 'pier', activity: 'закупка рыбы на причале' },
      { startHour: 18, locationId: 'tavern', activity: 'вечерняя смена в таверне' },
    ]);

    const stepRoutine = await schedules.stepUntil(story.id, branchB.id, { day: 1, hour: 14, minute: 0 }, { elapsedMinutes: 60 });
    expect(stepRoutine.moves.length).toBe(1);
    expect(stepRoutine.moves[0]?.source).toBe('routine');
    expect(world.getWorldState(story.id, branchB.id).actors.maria?.locationId).toBe('pier');

    await runtime.stop();
  });
});
