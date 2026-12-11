import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import { createWorldPlugin, type WorldService, type WorldState } from '@bestrp/plugin-world';
import { createBranchesPlugin, type BranchService } from '../src/index';

const runtimes: EngineRuntime[] = [];

function makeBaseWorld(): WorldState {
  return {
    schemaVersion: 1,
    worldId: 'port-city',
    playerActorId: 'hero',
    clock: { day: 1, hour: 20, minute: 0 },
    locations: {
      pier: { id: 'pier', name: 'Причал', description: 'Причал.', connections: ['tavern', 'docks'] },
      tavern: { id: 'tavern', name: 'Таверна', description: 'Таверна.', connections: ['pier'] },
      docks: { id: 'docks', name: 'Склады', description: 'Склады.', connections: ['pier'] },
    },
    actors: {
      hero: {
        id: 'hero',
        name: 'Герой',
        locationId: 'pier',
        isPlayer: true,
        description: 'Игрок',
        stats: { hp: 20 },
        relationships: { maria: { trust: 0 }, veld: { trust: 0 } },
      },
      maria: {
        id: 'maria',
        name: 'Мария',
        locationId: 'tavern',
        isPlayer: false,
        description: 'Трактирщица',
        stats: { hp: 15 },
        relationships: {},
      },
      veld: {
        id: 'veld',
        name: 'Вельд',
        locationId: 'docks',
        isPlayer: false,
        description: 'Советник',
        stats: { hp: 15 },
        relationships: {},
      },
    },
    items: {
      copper_key: {
        id: 'copper_key',
        name: 'Медный ключ',
        description: 'Ключ от склада',
        holderType: 'actor',
        holderId: 'hero',
      },
    },
    quests: {
      key_fate: {
        id: 'key_fate',
        name: 'Судьба ключа',
        description: 'Отдать или спрятать',
        status: 'active',
        allowedStatuses: ['active', 'completed', 'failed'],
      },
    },
    flags: {
      tavern_burned: false,
    },
  };
}

afterEach(async () => {
  while (runtimes.length > 0) {
    await runtimes.pop()!.stop();
  }
});

describe('Test #4 (R&D Spike — file 07 §4, file 17 Pyre, file 25 §77/84): Zero-leak Branch Rollback', () => {
  test('fork before key event, diverge 2 realities, block stale background worker, switch 10 times with 0 leaks', async () => {
    const runtime = new EngineRuntime();
    runtimes.push(runtime);
    await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
    await runtime.register(createWorldPlugin());
    await runtime.register(createBranchesPlugin());
    await runtime.start();

    const db = runtime.ctx.reflect.get('db', false) as DbService;
    const world = runtime.ctx.reflect.get('world', false) as WorldService;
    const branches = runtime.ctx.reflect.get('branches', false) as BranchService;

    const story = db.createStory({ title: 'Тест №4 — Две реальности' });
    const main = db.getMainBranch(story.id)!;
    branches.setActiveBranch(story.id, main.id);

    // Shared Turn 1 before the decisive fork
    world.initWorld(story.id, main.id, makeBaseWorld());
    const sharedTavernFact = db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Таверна «Три короны» открыта и принимает моряков',
      factType: 'world',
      trustLevel: 'canon',
      isPublic: true,
    });
    db.setPluginData({ pluginId: 'combat', storyId: story.id, branchId: main.id, key: 'hp', value: { hp: 20 } });

    const forkSeq = db.getBranch(main.id)!.headSeq;
    const sharedCheckpoint = branches.saveCheckpoint(story.id, main.id, 'Прибыли на причал с медным ключом');

    // Fork TWO independent branches from the exact same pre-decision moment
    const peaceBranch = branches.forkBranch({
      storyId: story.id,
      fromBranchId: main.id,
      atSeq: forkSeq,
      name: 'Мирный путь',
    });
    const heistBranch = branches.forkBranch({
      storyId: story.id,
      fromBranchId: main.id,
      atSeq: forkSeq,
      name: 'Путь кражи',
    });

    // --- Reality A (peaceBranch): go to tavern, hand key to Maria, complete quest, Maria secret ---
    branches.switchBranch(story.id, peaceBranch.id);
    const peaceApply = await world.proposeAndApply({
      storyId: story.id,
      branchId: peaceBranch.id,
      source: 'llm',
      events: [
        { kind: 'move_actor', actorId: 'hero', locationId: 'tavern', reason: 'Пошёл в таверну' },
        { kind: 'transfer_item', itemId: 'copper_key', holderType: 'actor', holderId: 'maria', reason: 'Отдал ключ Марии' },
        { kind: 'adjust_relationship', sourceActorId: 'hero', targetActorId: 'maria', dimension: 'trust', delta: 20, reason: 'Честный поступок' },
        { kind: 'set_quest_status', questId: 'key_fate', status: 'completed', reason: 'Ключ в надёжных руках' },
        { kind: 'advance_time', minutes: 30, reason: 'Беседа в таверне' },
      ],
    });
    expect(peaceApply.ok).toBe(true);

    const peaceSecret = db.addFact({
      storyId: story.id,
      branchId: peaceBranch.id,
      content: 'Мария спрятала медный ключ в тайнике за бочкой',
      factType: 'character',
      trustLevel: 'witnessed',
      isPublic: false,
      knowledge: [{ holderId: 'maria', epistemicState: 'knows', sourceHolder: 'self' }],
    });
    const peaceCheckpoint = branches.saveCheckpoint(story.id, peaceBranch.id, 'Ключ передан Марии в мирной таверне');

    // --- Reality B (heistBranch): go to docks, drop key at docks, burn tavern, Veld secret, hp=7 ---
    branches.switchBranch(story.id, heistBranch.id);
    const heistApply = await world.proposeAndApply({
      storyId: story.id,
      branchId: heistBranch.id,
      source: 'llm',
      events: [
        { kind: 'move_actor', actorId: 'hero', locationId: 'docks', reason: 'Пробрался на склады' },
        { kind: 'transfer_item', itemId: 'copper_key', holderType: 'location', holderId: 'docks', reason: 'Сбросил ключ на складе' },
        { kind: 'set_flag', key: 'tavern_burned', value: true, reason: 'Поджог таверны' },
        { kind: 'set_quest_status', questId: 'key_fate', status: 'failed', reason: 'План провалился' },
        { kind: 'advance_time', minutes: 120, reason: 'Ночная погоня' },
      ],
    });
    expect(heistApply.ok).toBe(true);

    db.invalidateFact(sharedTavernFact.id, { branchId: heistBranch.id, reason: 'Таверна сгорела' });
    const heistSecret = db.addFact({
      storyId: story.id,
      branchId: heistBranch.id,
      content: 'Вельд узнал, что поджог устроил герой на складах',
      factType: 'character',
      trustLevel: 'witnessed',
      isPublic: false,
      knowledge: [{ holderId: 'veld', epistemicState: 'knows', sourceHolder: 'self' }],
    });
    db.setPluginData({ pluginId: 'combat', storyId: story.id, branchId: heistBranch.id, key: 'hp', value: { hp: 7 } });
    const heistCheckpoint = branches.saveCheckpoint(story.id, heistBranch.id, 'Таверна сгорела, герой в бегах на складах');

    // --- Stale Background Task Attack (file 25 §77/84) ---
    // Start a slow background worker while on heistBranch...
    const staleGuard = branches.createTaskGuard(story.id, heistBranch.id);
    expect(staleGuard.isValid()).toBe(true);
    expect(staleGuard.signal.aborted).toBe(false);

    // ...player switches back to peaceBranch BEFORE the background worker writes!
    branches.switchBranch(story.id, peaceBranch.id);
    expect(staleGuard.isValid()).toBe(false);
    expect(staleGuard.signal.aborted).toBe(true);

    const staleAttempt = await staleGuard.commit(() => {
      db.addFact({
        storyId: story.id,
        branchId: peaceBranch.id,
        content: 'УТЕЧКА ИЗ СТАРОЙ ВЕТКИ: таверна сгорела!',
        factType: 'event',
        trustLevel: 'canon',
        isPublic: true,
      });
    });
    expect(staleAttempt.committed).toBe(false);
    expect(staleAttempt.reason).toBe('stale_branch');

    // Verify the leaked fact was NEVER written anywhere
    expect(
      db.searchFactsAsDirector({ storyId: story.id, branchId: peaceBranch.id, query: 'УТЕЧКА' }),
    ).toEqual([]);

    // --- 10 CONSECUTIVE SWITCHES BACK AND FORTH: ZERO LEAKS ALLOWED ---
    for (let i = 0; i < 10; i++) {
      const target = i % 2 === 0 ? peaceBranch.id : heistBranch.id;
      branches.switchBranch(story.id, target);

      const st = world.getWorldState(story.id, target);
      const validCps = branches.listValidCheckpoints(story.id, target).map((c) => c.id);
      const hp = db.getPluginData<{ hp: number }>('combat', story.id, target, 'hp')?.hp;

      if (target === peaceBranch.id) {
        expect(st.actors.hero?.locationId).toBe('tavern');
        expect(st.items.copper_key?.holderType).toBe('actor');
        expect(st.items.copper_key?.holderId).toBe('maria');
        expect(st.actors.hero?.relationships.maria?.trust).toBe(20);
        expect(st.quests.key_fate?.status).toBe('completed');
        expect(st.flags.tavern_burned).toBe(false);
        expect(st.clock).toEqual({ day: 1, hour: 20, minute: 30 });
        expect(hp).toBe(20);

        // Tavern fact is STILL active on peaceBranch; Maria knows peaceSecret; Veld does NOT see heistSecret
        expect(db.getFactById(sharedTavernFact.id, target)?.lifecycle).toBe('active');
        expect(db.searchFacts({ storyId: story.id, branchId: target, viewerId: 'maria', query: 'тайнике бочкой' }).map((f) => f.id)).toEqual([peaceSecret.id]);
        expect(db.searchFacts({ storyId: story.id, branchId: target, viewerId: 'veld', query: 'поджог складах' })).toEqual([]);

        // Only shared + peace checkpoints are valid (NEVER heistCheckpoint!)
        expect(validCps).toContain(sharedCheckpoint.id);
        expect(validCps).toContain(peaceCheckpoint.id);
        expect(validCps).not.toContain(heistCheckpoint.id);
      } else {
        expect(st.actors.hero?.locationId).toBe('docks');
        expect(st.items.copper_key?.holderType).toBe('location');
        expect(st.items.copper_key?.holderId).toBe('docks');
        expect(st.actors.hero?.relationships.maria?.trust).toBe(0);
        expect(st.quests.key_fate?.status).toBe('failed');
        expect(st.flags.tavern_burned).toBe(true);
        expect(st.clock).toEqual({ day: 1, hour: 22, minute: 0 });
        expect(hp).toBe(7);

        // Tavern fact is invalidated on heistBranch; Veld knows heistSecret; Maria does NOT see peaceSecret
        expect(db.getFactById(sharedTavernFact.id, target)?.lifecycle).toBe('invalidated');
        expect(db.searchFacts({ storyId: story.id, branchId: target, viewerId: 'veld', query: 'поджог складах' }).map((f) => f.id)).toEqual([heistSecret.id]);
        expect(db.searchFacts({ storyId: story.id, branchId: target, viewerId: 'maria', query: 'тайнике бочкой' })).toEqual([]);

        // Only shared + heist checkpoints are valid (NEVER peaceCheckpoint!)
        expect(validCps).toContain(sharedCheckpoint.id);
        expect(validCps).toContain(heistCheckpoint.id);
        expect(validCps).not.toContain(peaceCheckpoint.id);
      }
    }
  });
});
