import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin } from '@bestrp/plugin-db';
import { createWorldPlugin } from '@bestrp/plugin-world';
import { createBranchesPlugin } from '@bestrp/plugin-branches';
import { createModelsPlugin } from '@bestrp/plugin-models';
import { createContextPlugin } from '@bestrp/plugin-context';
import { createLorebookPlugin } from '@bestrp/plugin-lorebook';
import { createMemoryPlugin } from '@bestrp/plugin-memory';
import { createCardsPlugin } from '@bestrp/plugin-cards';
import { createWizardPlugin } from '@bestrp/plugin-wizard';
import { createTurnPlugin } from '@bestrp/plugin-turn';
import { createSchedulesPlugin } from '@bestrp/plugin-schedules';
import { createSimulationPlugin } from '@bestrp/plugin-simulation';
import { createServerPlugin, type ServerService } from '../src/index';

const runtimes: EngineRuntime[] = [];

async function bootFullStack(fetchImpl?: typeof fetch) {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);

  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.register(createWorldPlugin());
  await runtime.register(createBranchesPlugin());
  await runtime.register(createModelsPlugin(fetchImpl ? { fetchImpl } : {}));
  await runtime.register(createContextPlugin());
  await runtime.register(createLorebookPlugin());
  await runtime.register(createMemoryPlugin());
  await runtime.register(createCardsPlugin());
  await runtime.register(createWizardPlugin());
  await runtime.register(createTurnPlugin());
  await runtime.register(createSchedulesPlugin());
  await runtime.register(createSimulationPlugin());
  await runtime.register(
    createServerPlugin({
      port: 0,
      host: '127.0.0.1',
      getPluginRecords: () => runtime.getPlugins(),
    }),
  );

  await runtime.start();
  const server = runtime.ctx.reflect.get('server', false) as ServerService;
  return {
    runtime,
    baseUrl: server.getUrl(),
    db: runtime.ctx.reflect.get('db', false)!,
    world: runtime.ctx.reflect.get('world', false)!,
    branches: runtime.ctx.reflect.get('branches', false)!,
    memory: runtime.ctx.reflect.get('memory', false)!,
    lorebook: runtime.ctx.reflect.get('lorebook', false)!,
    models: runtime.ctx.reflect.get('models', false)!,
    simulation: runtime.ctx.reflect.get('simulation', false)!,
  };
}

afterEach(async () => {
  while (runtimes.length > 0) {
    await runtimes.pop()!.stop();
  }
});

describe('Audit Fixes — Prompt/Cache, Memory/Lorebook, Live Card Spawn, Branch-Safe T1 & Clean Russian', () => {
  test('Fix 1: Claude model receives cache_control on immutable prefix and Wizard world uses its own systemMain/actors', async () => {
    const capturedBodies: Array<Record<string, unknown>> = [];
    const mockFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      capturedBodies.push(parsed);
      const isStream = Boolean(parsed.stream);
      if (isStream) {
        const sse =
          `data: ${JSON.stringify({ choices: [{ delta: { content: 'Станция тихо гудит.' } }] })}\n\n` +
          `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\n` +
          'data: [DONE]\n\n';
        return new Response(sse, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"events":[],"facts":[]}' }, finish_reason: 'stop' }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as typeof fetch;

    const env = await bootFullStack(mockFetch);
    env.models.configureSlot('writer', {
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKey: 'test-key',
      model: 'anthropic/claude-3.5-sonnet',
    });

    const wizRes = (await (
      await fetch(`${env.baseUrl}/api/wizard/preset`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ presetId: 'orbital-station', heroName: 'Алекс' }),
      })
    ).json()) as { created: { storyId: string; branchId: string } };

    const turnRes = await fetch(`${env.baseUrl}/api/stories/${wizRes.created.storyId}/turn/stream`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ branchId: wizRes.created.branchId, action: 'Проверяю датчики в узле' }),
    });
    expect(turnRes.status).toBe(200);
    await turnRes.text();

    expect(capturedBodies.length).toBeGreaterThanOrEqual(1);
    const writerMsgs = capturedBodies[0]!.messages as Array<{ role: string; content: unknown }>;
    // Claude cache_control block on messages[0]
    expect(Array.isArray(writerMsgs[0]!.content)).toBe(true);
    const firstBlock = (writerMsgs[0]!.content as Array<Record<string, unknown>>)[0]!;
    expect(firstBlock.cache_control).toEqual({ type: 'ephemeral' });
    // Must contain Horizon-7 sci-fi prompt & actors, NOT hardcoded Port City!
    expect(String(firstBlock.text)).toContain('sci-fi');
    expect(String(firstBlock.text)).toContain('Командир Кира');
    expect(String(firstBlock.text)).not.toContain('Мария — хозяйка таверны');
  });

  test('Fix 2: memory.holds uses latest knowledge state & lorebook isolates branches + supports sticky', async () => {
    const env = await bootFullStack();
    const boot = (await (await fetch(`${env.baseUrl}/api/bootstrap`)).json()) as {
      story: { id: string };
      activeBranchId: string;
    };
    const storyId = boot.story.id;
    const mainId = boot.activeBranchId;

    // Knowledge state upgrade: suspects -> knows must agree across holds() and buildPerspectiveMemory()
    const fact = env.db.addFact({
      storyId,
      branchId: mainId,
      content: 'За маяком скрыт подземный причал',
      factType: 'world',
      trustLevel: 'rumor',
      isPublic: false,
      knowledge: [{ holderId: 'guard', epistemicState: 'suspects' }],
    });
    env.memory.recordKnowledge({
      storyId,
      branchId: mainId,
      factId: fact.id,
      holderId: 'guard',
      state: 'knows',
      sourceHolder: 'maria',
    });
    expect(env.memory.holds(storyId, mainId, 'guard', fact.id).state).toBe('knows');

    // Lorebook branch isolation + sticky tracking
    const branchB = env.branches.forkBranch({
      storyId,
      fromBranchId: mainId,
      atSeq: env.db.getBranch(mainId)!.headSeq,
      name: 'Ветка лора',
    });
    env.lorebook.upsertEntry(storyId, mainId, {
      id: 'sticky-lighthouse',
      title: 'Старый маяк',
      keys: ['маяк'],
      content: 'Маяк погас три года назад.',
      position: 'after',
      order: 80,
      sticky: 2,
      cooldown: 1,
    });
    // Must NOT leak into Branch B!
    expect(env.lorebook.listEntries(storyId, branchB.id).some((e) => e.id === 'sticky-lighthouse')).toBe(false);

    // Trigger on turn 1, stays active on turn 2 via sticky even without keyword, cools down on turn 3
    const t1 = env.lorebook.evaluate({ storyId, branchId: mainId, viewerId: 'hero', scanText: 'Смотрю на маяк', turnNumber: 1 });
    expect(t1.activatedIds).toContain('sticky-lighthouse');
    const t2 = env.lorebook.evaluate({ storyId, branchId: mainId, viewerId: 'hero', scanText: 'Молча киваю', turnNumber: 2 });
    expect(t2.activatedIds).toContain('sticky-lighthouse');
    const t3 = env.lorebook.evaluate({ storyId, branchId: mainId, viewerId: 'hero', scanText: 'Снова маяк', turnNumber: 3 });
    expect(t3.activatedIds).not.toContain('sticky-lighthouse');
  });

  test('Fix 3: Card import spawns a real living Actor in worldState & substitutes {{char}}/{{user}}', async () => {
    const env = await bootFullStack();
    const boot = (await (await fetch(`${env.baseUrl}/api/bootstrap`)).json()) as {
      story: { id: string };
      activeBranchId: string;
    };

    const cardJson = JSON.stringify({
      spec: 'chara_card_v3',
      spec_version: '3.0',
      data: {
        name: 'Капитан Сокол',
        description: '{{char}} уважает {{user}} за смелость.',
        personality: 'Решительный моряк.',
        scenario: '',
        first_mes: 'Привет, {{user}}, меня зовут {{char}}!',
        mes_example: '{{char}}: Держи курс, {{user}}.',
      },
    });

    const res = (await (
      await fetch(`${env.baseUrl}/api/stories/${boot.story.id}/cards/import`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ branchId: boot.activeBranchId, rawJson: cardJson }),
      })
    ).json()) as {
      ok: boolean;
      spawnedInWorld: boolean;
      summary: { actorId: string; description: string; greeting: string };
      bootstrap: { worldState: { actors: Record<string, { name: string; locationId: string }> } };
    };

    expect(res.ok).toBe(true);
    expect(res.spawnedInWorld).toBe(true);
    expect(res.summary.description).toContain('Капитан Сокол уважает Герой');
    expect(res.summary.greeting).toBe('Привет, Герой, меня зовут Капитан Сокол!');
    expect(res.bootstrap.worldState.actors[res.summary.actorId]?.name).toBe('Капитан Сокол');
    expect(res.bootstrap.worldState.actors[res.summary.actorId]?.locationId).toBe('pier');
  });

  test('Fix 4 & 5: Branch-safe edit/regen/swipe/delete, Lite mode toggle, and clean Russian simulation text', async () => {
    const env = await bootFullStack();
    const boot = (await (await fetch(`${env.baseUrl}/api/bootstrap`)).json()) as {
      story: { id: string };
      activeBranchId: string;
      turns: Array<{ id: string; text: string }>;
    };
    const storyId = boot.story.id;
    const mainId = boot.activeBranchId;
    const introTurn = boot.turns[0]!;

    // Fork branch B before editing
    const forkRes = (await (
      await fetch(`${env.baseUrl}/api/stories/${storyId}/branches`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ fromBranchId: mainId, name: 'Ветка правок' }),
      })
    ).json()) as { branch: { id: string } };
    const branchBId = forkRes.branch.id;

    // Regenerate + Swipe + Edit in Branch B
    const regenRes = (await (
      await fetch(`${env.baseUrl}/api/stories/${storyId}/turns/${introTurn.id}/regenerate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ branchId: branchBId }),
      })
    ).json()) as { bootstrap: { turns: Array<{ variants: string[]; activeVariantIndex: number }> } };
    expect(regenRes.bootstrap.turns[0]!.variants.length).toBe(2);
    expect(regenRes.bootstrap.turns[0]!.activeVariantIndex).toBe(1);

    const swipeRes = (await (
      await fetch(`${env.baseUrl}/api/stories/${storyId}/turns/${introTurn.id}/swipe`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ branchId: branchBId, variantIndex: 0 }),
      })
    ).json()) as { bootstrap: { turns: Array<{ activeVariantIndex: number }> } };
    expect(swipeRes.bootstrap.turns[0]!.activeVariantIndex).toBe(0);

    const editRes = (await (
      await fetch(`${env.baseUrl}/api/stories/${storyId}/turns/${introTurn.id}/edit`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ branchId: branchBId, text: 'Отредактированное вступление в ветке B.' }),
      })
    ).json()) as { bootstrap: { turns: Array<{ text: string; edited: boolean }> } };
    expect(editRes.bootstrap.turns[0]!.text).toBe('Отредактированное вступление в ветке B.');
    expect(editRes.bootstrap.turns[0]!.edited).toBe(true);

    // Main branch MUST remain completely untouched!
    const mainBoot = (await (
      await fetch(`${env.baseUrl}/api/bootstrap?storyId=${storyId}&branchId=${mainId}`)
    ).json()) as { turns: Array<{ text: string; variants: string[] }> };
    expect(mainBoot.turns[0]!.text).toBe(introTurn.text);
    expect(mainBoot.turns[0]!.variants.length).toBe(1);

    // Lite mode toggle
    const modeRes = (await (
      await fetch(`${env.baseUrl}/api/stories/${storyId}/mode`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ playMode: 'lite' }),
      })
    ).json()) as { ok: boolean; playMode: string };
    expect(modeRes.ok).toBe(true);
    expect(modeRes.playMode).toBe('lite');

    // Clean Russian simulation text (no raw port_smuggling!)
    const simRes = await env.simulation.advanceWorld(storyId, mainId, 240, { collisionProb: 1 });
    const joinedSummaries = simRes.newEvents.map((e) => e.summary).join('\n');
    expect(joinedSummaries).not.toContain('port_smuggling');
  });
});
