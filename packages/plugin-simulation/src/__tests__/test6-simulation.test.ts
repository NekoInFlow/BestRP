import { describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin } from '@bestrp/plugin-db';
import { createWorldPlugin, type WorldState } from '@bestrp/plugin-world';
import { createBranchesPlugin } from '@bestrp/plugin-branches';
import { createMemoryPlugin } from '@bestrp/plugin-memory';
import { createContextPlugin } from '@bestrp/plugin-context';
import { createSchedulesPlugin } from '@bestrp/plugin-schedules';
import {
  advanceGoalWithRoll,
  applyHexDrift,
  buildHexVoiceGuide,
  computeTimeskipTicks,
  createSimulationPlugin,
  KARMA_CAP,
  TIMESKIP_CAP,
  type NpcGoal,
} from '../index';

function buildPortWorld(): WorldState {
  return {
    schemaVersion: 1,
    worldId: 'noir-port',
    playerActorId: 'hero',
    clock: { day: 1, hour: 19, minute: 0 },
    locations: {
      pier: { id: 'pier', name: 'Причал', description: 'Пирс', connections: ['tavern', 'docks'] },
      tavern: { id: 'tavern', name: 'Таверна «Три короны»', description: 'Зал', connections: ['pier', 'gate'] },
      docks: { id: 'docks', name: 'Портовые склады', description: 'Склады', connections: ['pier'] },
      gate: { id: 'gate', name: 'Северные ворота', description: 'Ворота', connections: ['tavern', 'citadel'] },
      citadel: { id: 'citadel', name: 'Закрытая цитадель', description: 'Крепость', connections: ['gate'] },
    },
    actors: {
      hero: { id: 'hero', name: 'Герой', locationId: 'pier', isPlayer: true, description: 'Игрок', stats: { hp: 20 }, relationships: {} },
      maria: { id: 'maria', name: 'Мария', locationId: 'tavern', isPlayer: false, description: 'Хозяйка', stats: { hp: 15 }, relationships: { veld: { trust: 0 }, guard: { trust: 10 } } },
      veld: { id: 'veld', name: 'Советник Вельд', locationId: 'docks', isPlayer: false, description: 'Чиновник', stats: { hp: 18 }, relationships: { maria: { trust: 0 }, guard: { trust: 10 } } },
      guard: { id: 'guard', name: 'Стражник', locationId: 'gate', isPlayer: false, description: 'Караульный', stats: { hp: 25 }, relationships: { maria: { trust: 10 }, veld: { trust: 10 } } },
    },
    items: {},
    quests: {},
    flags: {},
  };
}

async function createSimRuntime() {
  const runtime = new EngineRuntime();
  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.register(createWorldPlugin());
  await runtime.register(createBranchesPlugin());
  await runtime.register(createMemoryPlugin());
  await runtime.register(createContextPlugin());
  await runtime.register(createSchedulesPlugin());
  await runtime.register(createSimulationPlugin());
  await runtime.start();
  return {
    runtime,
    db: runtime.ctx.reflect.get('db', false)!,
    world: runtime.ctx.reflect.get('world', false)!,
    branches: runtime.ctx.reflect.get('branches', false)!,
    memory: runtime.ctx.reflect.get('memory', false)!,
    context: runtime.ctx.reflect.get('context', false)!,
    schedules: runtime.ctx.reflect.get('schedules', false)!,
    simulation: runtime.ctx.reflect.get('simulation', false)!,
  };
}

describe('plugin:simulation — чистая математика автономии (corpus 11 [О])', () => {
  test('карма против зависания Алдена: +2 за провал до +6, сброс при успехе', () => {
    const profile = {
      actorId: 'maria',
      hex: { drive: 0, diligence: 0, boldness: 0, warmth: 0, empathy: 0, composure: 0 },
      tier: 'deep' as const,
      activity: 3,
      traits: [],
    };
    let goal: NpcGoal = {
      id: 'g1',
      actorId: 'maria',
      title: 'Проверка кармы',
      scale: 'med',
      progress: 0,
      quota: 10,
      failStreak: 0,
      karma: 0,
      status: 'active',
    };

    // 3 провала подряд -> карма растёт 2 -> 4 -> 6 (cap)
    goal = advanceGoalWithRoll(goal, profile, 4).updatedGoal;
    expect(goal.karma).toBe(2);
    goal = advanceGoalWithRoll(goal, profile, 4).updatedGoal;
    expect(goal.karma).toBe(4);
    goal = advanceGoalWithRoll(goal, profile, 4).updatedGoal;
    expect(goal.karma).toBe(KARMA_CAP);

    // С кармой +6 даже слабый бросок 5 даёт 11 >= DC(10) -> успех и сброс кармы!
    const rescued = advanceGoalWithRoll(goal, profile, 5);
    expect(rescued.band).toBe('successBut');
    expect(rescued.updatedGoal.karma).toBe(0);
    expect(rescued.updatedGoal.failStreak).toBe(0);
    expect(rescued.updatedGoal.progress).toBe(1);
  });

  test('дрейф личности запрещает шаг > ±1 и строит речевые подсказки по осям', () => {
    const hex = { drive: 2, diligence: 0, boldness: 0, warmth: -2, empathy: 0, composure: 3 };
    expect(applyHexDrift(hex, 'warmth', 2).ok).toBe(false);
    expect(applyHexDrift(hex, 'warmth', -3).ok).toBe(false);

    const okDrift = applyHexDrift(hex, 'warmth', 1);
    expect(okDrift.ok).toBe(true);
    if (okDrift.ok) {
      expect(okDrift.hex.warmth).toBe(-1);
    }

    const cues = buildHexVoiceGuide('Советник Вельд', hex);
    expect(cues.length).toBe(3);
    expect(cues.some((c) => c.includes('напористо'))).toBe(true);
    expect(cues.some((c) => c.includes('без любезностей'))).toBe(true);
    expect(cues.some((c) => c.includes('ледяное спокойствие'))).toBe(true);
  });

  test('логарифмический бюджет прыжка времени никогда не превышает TIMESKIP_CAP (10)', () => {
    expect(computeTimeskipTicks(60)).toBeLessThanOrEqual(3);
    expect(computeTimeskipTicks(24 * 60)).toBeLessThanOrEqual(8);
    expect(computeTimeskipTicks(30 * 24 * 60)).toBe(TIMESKIP_CAP);
    expect(computeTimeskipTicks(365 * 24 * 60)).toBe(TIMESKIP_CAP);
  });
});

describe('Тест #6 (файл 07 §4): Автономная активность, AD-6 слухи и откат веток', () => {
  test('Тест #6: промотка времени без игрока двигает NPC, цели и столкновения с $0 LLM и строгой остановкой', async () => {
    const env = await createSimRuntime();
    const story = env.db.createStory({ title: 'Портовый город' });
    const main = env.db.getMainBranch(story.id)!;
    env.world.initWorld(story.id, main.id, buildPortWorld());

    // Промотка на 2 часа (с 19:00 до 21:00): Вельд по распорядку идёт docks -> pier -> tavern!
    const res1 = await env.simulation.advanceWorld(story.id, main.id, 120, { collisionProb: 1 });
    expect(res1.llmCalls).toBe(0);
    expect(res1.costUsd).toBe(0);
    expect(res1.currentClock).toEqual({ day: 1, hour: 21, minute: 0 });
    expect(res1.moves.length).toBeGreaterThan(0);
    expect(env.world.getWorldState(story.id, main.id).actors.veld?.locationId).toBe('tavern');

    // Проверяем причинную хронологию событий
    for (let i = 1; i < res1.newEvents.length; i++) {
      expect(res1.newEvents[i]!.totalMinutes).toBeGreaterThanOrEqual(res1.newEvents[i - 1]!.totalMinutes);
    }

    // Проверяем, что столкновение интересов Марии и Вельда (общий subjectTag port_smuggling) зафиксировано!
    expect(res1.newEvents.some((e) => e.kind === 'collision')).toBe(true);

    // Огромный прыжок времени на 30 дней: строгий лимит <= 10 тиков, 0 вызовов LLM, без зависания!
    const res30d = await env.simulation.advanceWorld(story.id, main.id, 30 * 24 * 60);
    expect(res30d.ticksExecuted).toBe(TIMESKIP_CAP);
    expect(res30d.llmCalls).toBe(0);
    expect(res30d.costUsd).toBe(0);
    expect(res30d.currentClock.day).toBe(31);

    // Проверяем интеграцию с turn:before_prompt — сводка попадает в fresh, не ломая immutablePrefixHash!
    const p1 = await env.context.compilePrompt({
      storyId: story.id,
      branchId: main.id,
      maxContextTokens: 4000,
      maxResponseTokens: 500,
      systemMain: 'Стабильный системный промпт.',
      stateProjection: 'Игрок на причале.',
      controlPrompts: 'Отвечай на русском.',
    });
    const fullPromptText = p1.messages.map((m) => m.content).join('\n');
    expect(fullPromptText).toContain('[ЗА КАДРОМ ПРОИЗОШЛО]');

    await env.runtime.stop();
  });

  test('AD-6 слухи: hides-секрет НИКОГДА не утекает, а knows-факт идёт по цепочке с sourceHolder и искажением', async () => {
    const env = await createSimRuntime();
    const story = env.db.createStory({ title: 'Тест слухов' });
    const main = env.db.getMainBranch(story.id)!;
    const world = buildPortWorld();
    // Посадим Марию и Вельда вместе в таверну, а Стражника пока у ворот
    world.actors.veld!.locationId = 'tavern';
    env.world.initWorld(story.id, main.id, world);
    env.simulation.ensureInitialized(story.id, main.id);

    // Отключим переезды на время теста слухов, оставив их в таверне
    env.schedules.setRoutine(story.id, main.id, 'maria', [{ startHour: 0, locationId: 'tavern', activity: 'в таверне' }]);
    env.schedules.setRoutine(story.id, main.id, 'veld', [{ startHour: 0, locationId: 'tavern', activity: 'в таверне' }]);
    env.schedules.setRoutine(story.id, main.id, 'guard', [{ startHour: 0, locationId: 'gate', activity: 'у ворот' }]);

    // Факт 1: Мария СКРЫВАЕТ тайник (hides) -> НЕ ДОЛЖЕН утечь Вельду!
    const secretFact = env.db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Мария прячет доказательства против Вельда за бочкой',
      factType: 'character',
      trustLevel: 'canon',
      isPublic: false,
      knowledge: [{ holderId: 'maria', epistemicState: 'hides' }],
    });

    // Факт 2: Мария ЗНАЕТ (knows) про ночной корабль -> может обсудить с Вельдом в таверне!
    const rumorFact = env.db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Сегодня ночью в залив войдёт корабль без опознавательных флагов',
      factType: 'event',
      trustLevel: 'witnessed',
      isPublic: false,
      knowledge: [{ holderId: 'maria', epistemicState: 'knows' }],
    });

    const step1 = await env.simulation.advanceWorld(story.id, main.id, 60);

    // Секрет hides НЕ утёк никому!
    expect(env.memory.holds(story.id, main.id, 'veld', secretFact.id).holds).toBe(false);
    expect(env.memory.holds(story.id, main.id, 'guard', secretFact.id).holds).toBe(false);

    // Факт про корабль перешёл от Марии к Вельду с указанием sourceHolder='maria'
    const veldHolds = env.memory.holds(story.id, main.id, 'veld', rumorFact.id);
    expect(veldHolds.holds).toBe(true);
    expect(veldHolds.sourceHolder).toBe('maria');
    expect(step1.newRumors.length).toBeGreaterThanOrEqual(1);

    // Теперь Вельд идёт к Стражнику у ворот -> пересказ во 2-м колене (sourceHolder='veld')
    env.schedules.setRoutine(story.id, main.id, 'veld', [{ startHour: 0, locationId: 'gate', activity: 'идёт к воротам' }]);
    await env.simulation.advanceWorld(story.id, main.id, 120);

    const guardHolds = env.memory.holds(story.id, main.id, 'guard', rumorFact.id);
    expect(guardHolds.holds).toBe(true);
    expect(guardHolds.sourceHolder).toBe('veld');
    // Во втором колене это уже либо 'suspects', либо искажённый 'false_belief' (не чистое 'knows'!)
    expect(['suspects', 'false_belief']).toContain(guardHolds.state);

    await env.runtime.stop();
  });

  test('изоляция веток: промотка 12 часов в ветке B не трогает ветку A', async () => {
    const env = await createSimRuntime();
    const story = env.db.createStory({ title: 'Ветки симуляции' });
    const main = env.db.getMainBranch(story.id)!;
    env.world.initWorld(story.id, main.id, buildPortWorld());
    env.simulation.ensureInitialized(story.id, main.id);

    const branchB = env.branches.forkBranch({
      storyId: story.id,
      fromBranchId: main.id,
      atSeq: env.db.getBranch(main.id)!.headSeq,
      name: 'Ветка будущего',
    });

    await env.simulation.advanceWorld(story.id, branchB.id, 12 * 60);

    const snapA = env.simulation.getSnapshot(story.id, main.id);
    const snapB = env.simulation.getSnapshot(story.id, branchB.id);

    expect(snapA.clock).toEqual({ day: 1, hour: 19, minute: 0 });
    expect(snapA.totalTicksRun).toBe(0);
    expect(snapA.chronicle.length).toBe(0);

    expect(snapB.clock).toEqual({ day: 2, hour: 7, minute: 0 });
    expect(snapB.totalTicksRun).toBeGreaterThan(0);
    expect(snapB.chronicle.length).toBeGreaterThan(0);

    await env.runtime.stop();
  });
});
