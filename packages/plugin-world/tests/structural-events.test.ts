import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import {
  buildStateProjection,
  createWorldPlugin,
  validateAndApplyEvent,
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
    clock: { day: 1, hour: 18, minute: 0 },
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

async function bootWorld() {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);
  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.register(createWorldPlugin());
  await runtime.start();

  const db = runtime.ctx.reflect.get('db', false) as DbService;
  const world = runtime.ctx.reflect.get('world', false) as WorldService;
  const story = db.createStory({ title: 'Портовый город' });
  const main = db.getMainBranch(story.id)!;
  world.initWorld(story.id, main.id, baseState());

  return { db, world, story, main };
}

afterEach(async () => {
  while (runtimes.length > 0) await runtimes.pop()!.stop();
});

describe('Структурные события мира (09-PLAN 2.1)', () => {
  test('улица, лавка и житель: проекция мира их видит', () => {
    const state = baseState();

    const street = validateAndApplyEvent(
      state,
      {
        kind: 'add_location',
        locationId: 'street',
        name: 'Рыбная улица',
        description: 'Узкая улица между причалом и рынком.',
        connections: ['pier'],
        reason: 'Герой повернул в переулок',
      },
      'director',
    );
    expect(street.ok).toBe(true);

    const shop = validateAndApplyEvent(
      state,
      {
        kind: 'add_location',
        locationId: 'shop',
        name: 'Лавка вдовы Грет',
        description: 'Сети, крючки и сушёная рыба.',
        connections: ['street'],
        reason: 'Герой вошёл в лавку',
      },
      'director',
    );
    expect(shop.ok).toBe(true);

    const resident = validateAndApplyEvent(
      state,
      {
        kind: 'add_actor',
        actorId: 'greta',
        name: 'Вдова Грет',
        locationId: 'shop',
        description: 'Держит лавку и всё замечает.',
        reason: 'Хозяйка лавки вышла к прилавку',
      },
      'director',
    );
    expect(resident.ok).toBe(true);

    const knife = validateAndApplyEvent(
      state,
      {
        kind: 'add_item',
        itemId: 'fish_knife',
        name: 'Рыбный нож',
        description: 'Тяжёлый, с потёртой рукоятью.',
        holderType: 'location',
        holderId: 'shop',
        reason: 'Нож лежит на прилавке',
      },
      'director',
    );
    expect(knife.ok).toBe(true);

    const quest = validateAndApplyEvent(
      state,
      {
        kind: 'add_quest',
        questId: 'greta_debt',
        name: 'Долг вдовы',
        description: 'Узнать, кто задолжал Грет и почему молчит.',
        reason: 'Грет обмолвилась о долге',
      },
      'director',
    );
    expect(quest.ok).toBe(true);

    // Целостность мира не сломана
    expect(validateWorldState(state)).toEqual([]);

    // Улица связала причал и лавку в обе стороны
    expect(state.locations.street!.connections).toContain('pier');
    expect(state.locations.pier!.connections).toContain('street');
    expect(state.locations.street!.connections).toContain('shop');

    // Герой идёт по улице в лавку — проекция показывает жителя, предмет и улицу рядом
    state.actors.hero!.locationId = 'street';
    const projection = buildStateProjection(state, 'hero');
    expect(projection.connectedLocations.map((l) => l.id).sort()).toEqual(['pier', 'shop']);

    state.actors.hero!.locationId = 'shop';
    const inShop = buildStateProjection(state, 'hero');
    expect(inShop.actorsHere.map((a) => a.id).sort()).toEqual(['greta', 'hero']);
    expect(inShop.visibleItems.map((i) => i.id)).toEqual(['fish_knife']);
    expect(inShop.activeQuests.map((q) => q.id)).toEqual(['greta_debt']);
  });

  test('изменение места и связь: имя меняется, путь появляется', () => {
    const state = baseState();

    const renamed = validateAndApplyEvent(
      state,
      {
        kind: 'update_location',
        locationId: 'tavern',
        name: 'Таверна «Три короны»',
        description: 'Тёплый зал с запахом хлеба.',
        reason: 'Таверну назвали по вывеске',
      },
      'director',
    );
    expect(renamed.ok).toBe(true);
    expect(state.locations.tavern!.name).toBe('Таверна «Три короны»');

    const connected = validateAndApplyEvent(
      state,
      {
        kind: 'connect_locations',
        fromId: 'pier',
        toId: 'tavern',
        reason: 'Между ними есть проход',
      },
      'director',
    );
    expect(connected.ok).toBe(true);
    expect(validateWorldState(state)).toEqual([]);
  });

  test('кривые данные отклоняются с понятной причиной', () => {
    const state = baseState();
    const cases: Array<{ raw: unknown; expectInError: string }> = [
      {
        raw: {
          kind: 'add_location',
          locationId: 'street',
          name: 'Улица',
          description: '',
          connections: ['nowhere'],
          reason: 'тест',
        },
        expectInError: 'nowhere',
      },
      {
        raw: { kind: 'add_location', locationId: 'pier', name: 'Дубль', description: '', reason: 'тест' },
        expectInError: 'already exists',
      },
      {
        raw: { kind: 'add_location', locationId: 'street', name: '   ', description: '', reason: 'тест' },
        expectInError: 'name',
      },
      {
        raw: {
          kind: 'add_item',
          itemId: 'ghost',
          name: 'Призрак',
          description: '',
          holderType: 'actor',
          holderId: 'nobody',
          reason: 'тест',
        },
        expectInError: 'nobody',
      },
      {
        raw: {
          kind: 'add_quest',
          questId: 'q1',
          name: 'Дело',
          description: '',
          status: 'done',
          allowedStatuses: ['active', 'failed'],
          reason: 'тест',
        },
        expectInError: 'allowedStatuses',
      },
      {
        raw: { kind: 'update_location', locationId: 'tavern', reason: 'тест' },
        expectInError: 'nothing to update',
      },
      {
        raw: { kind: 'connect_locations', fromId: 'pier', toId: 'pier', reason: 'тест' },
        expectInError: 'itself',
      },
      {
        raw: {
          kind: 'add_location',
          locationId: 'street',
          name: 'Улица',
          description: 'x'.repeat(2001),
          reason: 'тест',
        },
        expectInError: 'description',
      },
      {
        raw: { kind: 'add_location', locationId: 'street', name: 'Улица', description: '', reason: '  ' },
        expectInError: 'reason',
      },
      {
        raw: {
          kind: 'add_location',
          locationId: 'street',
          name: 'Улица',
          description: '',
          reason: 'тест',
          hidden: true,
        },
        expectInError: 'Forbidden extra field',
      },
    ];

    for (const { raw, expectInError } of cases) {
      const res = validateAndApplyEvent(state, raw, 'director');
      expect(res.ok).toBe(false);
      expect(res.error ?? '').toContain(expectInError);
    }

    // Мир после отклонённых попыток не изменился
    expect(Object.keys(state.locations).sort()).toEqual(['pier', 'tavern']);
    expect(state.items).toEqual({});
  });

  test('два флага: механизм можно выключить, а LLM — не пускать по умолчанию', () => {
    const state = baseState();
    const raw = {
      kind: 'add_location',
      locationId: 'street',
      name: 'Улица',
      description: '',
      reason: 'тест',
    };

    const fromLlm = validateAndApplyEvent(state, raw, 'llm');
    expect(fromLlm.ok).toBe(false);
    expect(fromLlm.error ?? '').toContain('LLM');

    const llmAllowed = validateAndApplyEvent(state, raw, 'llm', {
      statDeltaLimit: 50,
      minStat: 0,
      maxStat: 1000,
      relDeltaLimit: 25,
      minRel: -100,
      maxRel: 100,
      maxEventsPerTurn: 20,
      structuralFromLlm: true,
    });
    expect(llmAllowed.ok).toBe(true);

    const off = validateAndApplyEvent(
      baseState(),
      { ...raw, locationId: 'street2' },
      'director',
      {
        statDeltaLimit: 50,
        minStat: 0,
        maxStat: 1000,
        relDeltaLimit: 25,
        minRel: -100,
        maxRel: 100,
        maxEventsPerTurn: 20,
        structuralEvents: false,
      },
    );
    expect(off.ok).toBe(false);
    expect(off.error ?? '').toContain('disabled');
  });

  test('через движок: событие пишется в журнал и мир переживает перечитывание', async () => {
    const { world, story, main } = await bootWorld();

    const res = await world.proposeAndApply({
      storyId: story.id,
      branchId: main.id,
      source: 'director',
      mode: 'strict',
      events: [
        {
          kind: 'add_location',
          locationId: 'street',
          name: 'Рыбная улица',
          description: 'Улица между причалом и рынком.',
          connections: ['pier'],
          reason: 'Мир достроен режиссёром',
        },
        {
          kind: 'add_actor',
          actorId: 'greta',
          name: 'Вдова Грет',
          locationId: 'street',
          description: 'Стоит у лавки.',
          reason: 'Новый житель улицы',
        },
      ],
    });

    expect(res.ok).toBe(true);
    expect(res.appliedEvents).toHaveLength(2);

    // Состояние читается заново из журнала событий — новые виды не ломают перечитывание
    const reloaded = world.getWorldState(story.id, main.id);
    expect(reloaded.locations.street?.name).toBe('Рыбная улица');
    expect(reloaded.actors.greta?.locationId).toBe('street');
    expect(validateWorldState(reloaded)).toEqual([]);
  });
});
