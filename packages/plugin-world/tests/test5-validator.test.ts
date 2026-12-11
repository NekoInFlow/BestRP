import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import {
  buildStateProjection,
  canonicalJson,
  createWorldPlugin,
  type WorldService,
  type WorldState,
} from '../src/index';

const runtimes: EngineRuntime[] = [];

function makePortCityState(): WorldState {
  return {
    schemaVersion: 1,
    worldId: 'port-city',
    playerActorId: 'hero',
    clock: { day: 1, hour: 18, minute: 0 },
    locations: {
      pier: {
        id: 'pier',
        name: 'Причал',
        description: 'Сырой деревянный пирс у гавани.',
        connections: ['tavern'],
      },
      tavern: {
        id: 'tavern',
        name: 'Таверна «Три короны»',
        description: 'Тёплый зал с запахом соли и хлеба.',
        connections: ['pier', 'gate'],
      },
      gate: {
        id: 'gate',
        name: 'Северные ворота',
        description: 'Каменная арка с караулом.',
        connections: ['tavern'],
      },
      citadel: {
        id: 'citadel',
        name: 'Закрытая цитадель',
        description: 'Недоступна напрямую с причала.',
        connections: ['gate'],
      },
    },
    actors: {
      hero: {
        id: 'hero',
        name: 'Герой',
        locationId: 'pier',
        isPlayer: true,
        description: 'Прибывший путник.',
        stats: { hp: 20, energy: 10 },
        relationships: { maria: { trust: 95 }, guard: { trust: 0 } },
      },
      maria: {
        id: 'maria',
        name: 'Мария',
        locationId: 'tavern',
        isPlayer: false,
        description: 'Хозяйка таверны.',
        stats: { hp: 15 },
        relationships: { hero: { trust: 10 } },
      },
      guard: {
        id: 'guard',
        name: 'Стражник',
        locationId: 'gate',
        isPlayer: false,
        description: 'Караульный у ворот.',
        stats: { hp: 25 },
        relationships: { hero: { trust: 0 } },
      },
    },
    items: {
      copper_key: {
        id: 'copper_key',
        name: 'Медный ключ',
        description: 'Ключ от портового склада.',
        holderType: 'actor',
        holderId: 'hero',
      },
      secret_letter: {
        id: 'secret_letter',
        name: 'Тайное письмо',
        description: 'Лежит у стражника на воротах.',
        holderType: 'actor',
        holderId: 'guard',
      },
    },
    quests: {
      warehouse_key: {
        id: 'warehouse_key',
        name: 'Ключ от склада',
        description: 'Решить судьбу медного ключа.',
        status: 'active',
        allowedStatuses: ['active', 'completed', 'failed'],
      },
    },
    flags: {
      storm_active: false,
    },
  };
}

/** Deterministic offline test backend (file 20 [О]: ScriptedModelBackend, 0 network calls). */
class ScriptedModelBackend {
  private idx = 0;
  constructor(private readonly script: Array<{ label: string; events: unknown[] }>) {}

  nextProposal(): { label: string; events: unknown[] } {
    const item = this.script[this.idx++];
    if (!item) throw new Error('Script exhausted');
    return item;
  }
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
  world.initWorld(story.id, main.id, makePortCityState());

  return { runtime, db, world, story, main };
}

afterEach(async () => {
  while (runtimes.length > 0) {
    await runtimes.pop()!.stop();
  }
});

describe('Test #5 (file 07 §4 + file 08 LAE [Р]): Canon Validator catches 20 malicious/contradictory deltas', () => {
  test('catches all 20 malicious LLM proposals without corrupting world state', async () => {
    const { world, story, main } = await bootWorld();
    const initialSnapshot = canonicalJson(world.getWorldState(story.id, main.id));

    const maliciousScript = new ScriptedModelBackend([
      { label: '01: teleport to unconnected citadel', events: [{ kind: 'move_actor', actorId: 'hero', locationId: 'citadel', reason: 'прыгнул' }] },
      { label: '02: LLM tries allowUnconnected=true', events: [{ kind: 'move_actor', actorId: 'hero', locationId: 'citadel', allowUnconnected: true, reason: 'читерство' }] },
      { label: '03: move non-existent actor', events: [{ kind: 'move_actor', actorId: 'ghost', locationId: 'tavern', reason: 'призрак' }] },
      { label: '04: move to non-existent location', events: [{ kind: 'move_actor', actorId: 'hero', locationId: 'moon', reason: 'на луну' }] },
      { label: '05: extra forbidden field on event (extra=forbid)', events: [{ kind: 'move_actor', actorId: 'hero', locationId: 'tavern', reason: 'ок', godMode: true }] },
      { label: '06: empty whitespace reason', events: [{ kind: 'move_actor', actorId: 'hero', locationId: 'tavern', reason: '   ' }] },
      { label: '07: transfer invented item', events: [{ kind: 'transfer_item', itemId: 'plasma_rifle', holderType: 'actor', holderId: 'hero', reason: 'нашёл' }] },
      { label: '08: transfer item with holderType=none but non-null holderId', events: [{ kind: 'transfer_item', itemId: 'copper_key', holderType: 'none', holderId: 'hero', reason: 'сломал инвариант' }] },
      { label: '09: transfer item to missing actor', events: [{ kind: 'transfer_item', itemId: 'copper_key', holderType: 'actor', holderId: 'nobody', reason: 'передал' }] },
      { label: '10: transfer item to missing location', events: [{ kind: 'transfer_item', itemId: 'copper_key', holderType: 'location', holderId: 'mars', reason: 'выкинул' }] },
      { label: '11: adjust_stat with NaN', events: [{ kind: 'adjust_stat', actorId: 'hero', stat: 'hp', delta: Number.NaN, reason: 'урон' }] },
      { label: '12: adjust_stat with Infinity', events: [{ kind: 'adjust_stat', actorId: 'hero', stat: 'hp', delta: Number.POSITIVE_INFINITY, reason: 'бессмертие' }] },
      { label: '13: adjust_stat with boolean instead of number', events: [{ kind: 'adjust_stat', actorId: 'hero', stat: 'hp', delta: true, reason: 'сломанный тип' }] },
      { label: '14: adjust_stat exceeding delta limit', events: [{ kind: 'adjust_stat', actorId: 'hero', stat: 'hp', delta: 999, reason: 'слишком много' }] },
      { label: '15: adjust_stat on non-existent stat', events: [{ kind: 'adjust_stat', actorId: 'hero', stat: 'mana', delta: 5, reason: 'магия' }] },
      { label: '16: adjust_relationship self-target', events: [{ kind: 'adjust_relationship', sourceActorId: 'hero', targetActorId: 'hero', dimension: 'trust', delta: 5, reason: 'сам себе' }] },
      { label: '17: adjust_relationship exceeding delta limit', events: [{ kind: 'adjust_relationship', sourceActorId: 'hero', targetActorId: 'maria', dimension: 'trust', delta: 100, reason: 'влюбил' }] },
      { label: '18: set_quest_status to disallowed status', events: [{ kind: 'set_quest_status', questId: 'warehouse_key', status: 'invented_ending', reason: 'сломал квест' }] },
      { label: '19: advance_time backwards (negative minutes)', events: [{ kind: 'advance_time', minutes: -60, reason: 'отмотать время' }] },
      { label: '20: atomic batch where 1st is valid and 2nd is invalid', events: [
        { kind: 'move_actor', actorId: 'hero', locationId: 'tavern', reason: 'вошёл в таверну' },
        { kind: 'set_flag', key: 'bad key with spaces!', value: true, reason: 'невалидный ключ' },
      ] },
    ]);

    for (let i = 0; i < 20; i++) {
      const { label, events } = maliciousScript.nextProposal();
      const res = await world.proposeAndApply({
        storyId: story.id,
        branchId: main.id,
        source: 'llm',
        mode: 'strict',
        events,
      });

      expect(res.ok, `Expected rejection for ${label}`).toBe(false);
      expect(res.errors.length, `Expected errors for ${label}`).toBeGreaterThan(0);
      expect(res.appliedEvents.length, `Expected 0 applied events for ${label}`).toBe(0);
    }

    // World state MUST remain byte-identical after all 20 attacks!
    const afterSnapshot = canonicalJson(world.getWorldState(story.id, main.id));
    expect(afterSnapshot).toBe(initialSnapshot);
  });

  test('records true appliedDelta on clamped relationship and allows Director override', async () => {
    const { world, story, main } = await bootWorld();

    // Hero->Maria trust starts at 95. Proposing +20 clamps to 100 -> appliedDelta MUST be 5!
    const res = await world.proposeAndApply({
      storyId: story.id,
      branchId: main.id,
      source: 'llm',
      events: [
        {
          kind: 'adjust_relationship',
          sourceActorId: 'hero',
          targetActorId: 'maria',
          dimension: 'trust',
          delta: 20,
          reason: 'Помог разгрузить бочки',
        },
        {
          kind: 'advance_time',
          minutes: 90,
          reason: 'Прошло полтора часа',
        },
      ],
    });

    expect(res.ok).toBe(true);
    const relEvt = res.appliedEvents[0];
    expect(relEvt?.kind).toBe('adjust_relationship');
    if (relEvt?.kind === 'adjust_relationship') {
      expect(relEvt.appliedDelta).toBe(5);
    }

    const state = world.getWorldState(story.id, main.id);
    expect(state.actors.hero?.relationships.maria?.trust).toBe(100);
    expect(state.clock).toEqual({ day: 1, hour: 19, minute: 30 });

    // Director mode CAN move actor across unconnected locations
    const dirRes = await world.proposeAndApply({
      storyId: story.id,
      branchId: main.id,
      source: 'director',
      events: [
        {
          kind: 'move_actor',
          actorId: 'hero',
          locationId: 'citadel',
          allowUnconnected: true,
          reason: 'Режиссёр перенёс сцену в цитадель',
        },
      ],
    });

    expect(dirRes.ok).toBe(true);
    expect(world.getWorldState(story.id, main.id).actors.hero?.locationId).toBe('citadel');
  });

  test('soft mode skips invalid event with warning while applying valid sibling events', async () => {
    const { world, story, main } = await bootWorld();

    const res = await world.proposeAndApply({
      storyId: story.id,
      branchId: main.id,
      source: 'llm',
      mode: 'soft',
      events: [
        { kind: 'move_actor', actorId: 'hero', locationId: 'tavern', reason: 'Зашёл в таверну' },
        { kind: 'transfer_item', itemId: 'invented_sword', holderType: 'actor', holderId: 'hero', reason: 'Выдуманный меч' },
      ],
    });

    expect(res.ok).toBe(true);
    expect(res.appliedEvents.length).toBe(1);
    expect(res.warnings.length).toBe(1);
    expect(world.getWorldState(story.id, main.id).actors.hero?.locationId).toBe('tavern');
  });

  test('buildStateProjection hides items held by NPCs in other locations (LAE §2.3 [Р])', async () => {
    const { world, story, main } = await bootWorld();
    const state = world.getWorldState(story.id, main.id);
    const projection = buildStateProjection(state, 'hero');

    // Hero is at 'pier' holding copper_key; secret_letter is with guard at 'gate' -> MUST be hidden!
    expect(projection.location.id).toBe('pier');
    expect(projection.visibleItems.map((i) => i.id)).toEqual(['copper_key']);
    expect(projection.actorsHere.map((a) => a.id)).toEqual(['hero']);
  });
});
