import { afterEach, describe, expect, test } from 'bun:test';
import { resolve } from 'node:path';
import { EngineRuntime, loadExternalPlugins } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import { createWorldPlugin, type WorldService, type WorldState } from '@bestrp/plugin-world';
import { createBranchesPlugin, type BranchService } from '@bestrp/plugin-branches';
import { createModelsPlugin, type ModelService } from '@bestrp/plugin-models';
import { createContextPlugin } from '@bestrp/plugin-context';
import { createTurnPlugin, type TurnService } from '../src/index';

const runtimes: EngineRuntime[] = [];

function sseResponse(deltas: string[]): Response {
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    start(c) {
      for (let i = 0; i < deltas.length; i++) {
        const isLast = i === deltas.length - 1;
        c.enqueue(
          enc.encode(
            `data: ${JSON.stringify({
              choices: [{ delta: { content: deltas[i] }, finish_reason: isLast ? 'stop' : null }],
            })}\n\n`,
          ),
        );
      }
      c.enqueue(enc.encode('data: [DONE]\n\n'));
      c.close();
    },
  });
  return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

function jsonReply(obj: unknown): Response {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content: JSON.stringify(obj) }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 180, completion_tokens: 60 },
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function makeWorld(): WorldState {
  return {
    schemaVersion: 1,
    worldId: 'port-city',
    playerActorId: 'hero',
    clock: { day: 1, hour: 19, minute: 0 },
    locations: {
      pier: { id: 'pier', name: 'Причал', description: 'Причал.', connections: ['tavern'] },
      tavern: { id: 'tavern', name: 'Таверна', description: 'Таверна.', connections: ['pier'] },
    },
    actors: {
      hero: {
        id: 'hero',
        name: 'Герой',
        locationId: 'pier',
        isPlayer: true,
        description: 'Игрок',
        stats: { hp: 20 },
        relationships: { maria: { trust: 0 } },
      },
      maria: {
        id: 'maria',
        name: 'Мария',
        locationId: 'tavern',
        isPlayer: false,
        description: 'Хозяйка таверны',
        stats: { hp: 15 },
        relationships: {},
      },
      veld: {
        id: 'veld',
        name: 'Вельд',
        locationId: 'pier',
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
      key_quest: {
        id: 'key_quest',
        name: 'Ключ',
        description: 'Судьба ключа',
        status: 'active',
        allowedStatuses: ['active', 'completed'],
      },
    },
    flags: {},
  };
}

async function bootHarness(fetchImpl: typeof fetch, loadDice = false) {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);
  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.register(createWorldPlugin());
  await runtime.register(createBranchesPlugin());
  await runtime.register(createModelsPlugin({ fetchImpl }));
  await runtime.register(createContextPlugin());
  await runtime.register(createTurnPlugin());

  if (loadDice) {
    await loadExternalPlugins(runtime, resolve(import.meta.dir, '../../../plugins'));
  }

  await runtime.start();

  const db = runtime.ctx.reflect.get('db', false) as DbService;
  const world = runtime.ctx.reflect.get('world', false) as WorldService;
  const branches = runtime.ctx.reflect.get('branches', false) as BranchService;
  const models = runtime.ctx.reflect.get('models', false) as ModelService;
  const turn = runtime.ctx.reflect.get('turn', false) as TurnService;

  models.configureSlot('writer', {
    baseUrl: 'https://api.test/v1',
    apiKey: 'sk-writer',
    model: 'writer-pro',
  });
  models.configureSlot('worker', {
    baseUrl: 'https://api.test/v1',
    apiKey: 'sk-worker',
    model: 'worker-fast',
  });

  const story = db.createStory({ title: 'Портовый город' });
  const main = db.getMainBranch(story.id)!;
  branches.setActiveBranch(story.id, main.id);
  world.initWorld(story.id, main.id, makeWorld());

  return { runtime, db, world, branches, models, turn, story, main };
}

afterEach(async () => {
  while (runtimes.length > 0) {
    await runtimes.pop()!.stop();
  }
});

describe('plugin:turn — 2-slot Writer streaming + background Worker extraction (file 29 [З])', () => {
  test('streams Writer prose first, then Worker extracts validated deltas and AD-6 secret facts', async () => {
    const timeline: string[] = [];

    const fakeFetch: typeof fetch = (async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { model: string; stream?: boolean };
      if (body.model === 'writer-pro') {
        timeline.push('writer_called');
        return sseResponse(['Дверь таверны ', 'тихо скрипнула.']);
      }
      timeline.push('worker_called');
      return jsonReply({
        events: [
          { kind: 'move_actor', actorId: 'hero', locationId: 'tavern', reason: 'Зашёл в таверну' },
          { kind: 'advance_time', minutes: 10, reason: 'Переход' },
        ],
        facts: [
          {
            content: 'Мария спрятала тайный ключ за бочкой',
            isPublic: false,
            holders: ['maria'],
            factType: 'character',
          },
        ],
      });
    }) as unknown as typeof fetch;

    const { db, world, turn, story, main } = await bootHarness(fakeFetch, true);
    const streamed: string[] = [];

    const res = await turn.executeTurn({
      storyId: story.id,
      branchId: main.id,
      action: 'Иду в таверну',
      systemMain: 'Пиши коротко по-русски.',
      rollDice: true,
      onDelta(chunk) {
        timeline.push(`delta:${chunk}`);
        streamed.push(chunk);
      },
    });

    const workerOutcome = await res.workerPromise;

    // Writer streamed prose strictly BEFORE worker ran!
    expect(timeline.indexOf('delta:Дверь таверны ')).toBeLessThan(timeline.indexOf('worker_called'));
    expect(streamed.join('')).toBe('Дверь таверны тихо скрипнула.');
    expect(res.diceNote).toContain('[Бросок d20');
    expect(workerOutcome.status).toBe('committed');
    expect(workerOutcome.appliedEvents.length).toBe(2);

    // World updated cleanly via LAE validator
    expect(world.getWorldState(story.id, main.id).actors.hero?.locationId).toBe('tavern');

    // AD-6 secret visible to maria, NEVER to veld
    expect(
      db.searchFacts({ storyId: story.id, branchId: main.id, viewerId: 'maria', query: 'тайный бочкой' }).length,
    ).toBe(1);
    expect(
      db.searchFacts({ storyId: story.id, branchId: main.id, viewerId: 'veld', query: 'тайный бочкой' }).length,
    ).toBe(0);
  });

  test('replaces contradicted Russian fact via AD-5 invalidation and skips duplicates (file 16 [Р])', async () => {
    const fakeFetch: typeof fetch = (async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { model: string };
      if (body.model === 'writer-pro') {
        return sseResponse(['Мария холодно отвела взгляд.']);
      }
      return jsonReply({
        events: [],
        facts: [
          // Duplicate of existing fact -> must be skipped
          { content: 'Таверна «Три короны» открыта', isPublic: true },
          // Contradiction / state change of existing trust fact -> must invalidate old & add new!
          { content: 'Мария больше не доверяет советнику Вельду', isPublic: true },
        ],
      });
    }) as unknown as typeof fetch;

    const { db, turn, story, main } = await bootHarness(fakeFetch);

    const openFact = db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Таверна "Три короны" открыта.',
      factType: 'world',
      trustLevel: 'canon',
      isPublic: true,
    });
    const oldTrustFact = db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Мария доверяет советнику Вельду',
      factType: 'relationship',
      trustLevel: 'canon',
      isPublic: true,
    });

    const res = await turn.executeTurn({
      storyId: story.id,
      branchId: main.id,
      action: 'Спрашиваю про Вельда',
      systemMain: 'Рассказчик.',
    });
    const workerOutcome = await res.workerPromise;

    expect(workerOutcome.status).toBe('committed');
    expect(workerOutcome.factsSkippedAsDuplicate).toBe(1);
    expect(workerOutcome.factsInvalidated).toBe(1);
    expect(workerOutcome.factsAdded).toBe(1);

    // Old trust fact is invalidated (AD-5), openFact still active, new distrust fact active!
    expect(db.getFactById(oldTrustFact.id, main.id)?.lifecycle).toBe('invalidated');
    expect(db.getFactById(openFact.id, main.id)?.lifecycle).toBe('active');
    const activeTexts = db.listActiveFacts(story.id, main.id).map((f) => f.content);
    expect(activeTexts).toContain('Мария больше не доверяет советнику Вельду');
    expect(activeTexts.length).toBe(2);
  });

  test('repairs invalid Worker delta in 1 shot via generateWithRepair (temp=0.2)', async () => {
    let workerCall = 0;
    const fakeFetch: typeof fetch = (async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { model: string };
      if (body.model === 'writer-pro') {
        return sseResponse(['Ты отдал ключ Марии.']);
      }
      workerCall++;
      if (workerCall === 1) {
        return jsonReply({
          events: [{ kind: 'transfer_item', itemId: 'ghost_key', holderType: 'actor', holderId: 'maria', reason: 'Отдал' }],
          facts: [],
        });
      }
      return jsonReply({
        events: [{ kind: 'transfer_item', itemId: 'copper_key', holderType: 'actor', holderId: 'maria', reason: 'Отдал медный ключ' }],
        facts: [],
      });
    }) as unknown as typeof fetch;

    const { world, turn, story, main } = await bootHarness(fakeFetch);
    const res = await turn.executeTurn({
      storyId: story.id,
      branchId: main.id,
      action: 'Отдаю ключ Марии',
      systemMain: 'Рассказчик.',
    });
    const workerOutcome = await res.workerPromise;

    expect(workerOutcome.status).toBe('committed');
    expect(workerOutcome.repaired).toBe(true);
    expect(workerCall).toBe(2);
    expect(world.getWorldState(story.id, main.id).items.copper_key?.holderId).toBe('maria');
  });

  test('blocks stale background Worker from writing when player switches branches mid-extraction', async () => {
    let releaseWorker!: () => void;
    const workerGate = new Promise<void>((resolve) => {
      releaseWorker = resolve;
    });

    const fakeFetch: typeof fetch = (async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { model: string };
      if (body.model === 'writer-pro') {
        return sseResponse(['Сцена завершена.']);
      }
      // Delay worker until test switches branches!
      await workerGate;
      return jsonReply({
        events: [{ kind: 'move_actor', actorId: 'hero', locationId: 'tavern', reason: 'Поздняя запись' }],
        facts: [{ content: 'УТЕЧКА В ЧУЖУЮ ВЕТКУ', isPublic: true }],
      });
    }) as unknown as typeof fetch;

    const { db, world, branches, turn, story, main } = await bootHarness(fakeFetch);
    const alt = branches.forkBranch({
      storyId: story.id,
      fromBranchId: main.id,
      atSeq: db.getBranch(main.id)!.headSeq,
      name: 'Другая реальность',
    });

    const res = await turn.executeTurn({
      storyId: story.id,
      branchId: main.id,
      action: 'Иду в таверну',
      systemMain: 'Рассказчик.',
    });

    // Player switches branch BEFORE slow background Worker finishes!
    branches.switchBranch(story.id, alt.id);
    releaseWorker();

    const workerOutcome = await res.workerPromise;
    expect(workerOutcome.status).toBe('aborted_stale_branch');

    // Neither branch received the leaked move or leaked fact!
    expect(world.getWorldState(story.id, main.id).actors.hero?.locationId).toBe('pier');
    expect(world.getWorldState(story.id, alt.id).actors.hero?.locationId).toBe('pier');
    expect(db.listActiveFacts(story.id, main.id)).toEqual([]);
    expect(db.listActiveFacts(story.id, alt.id)).toEqual([]);
  });
});
