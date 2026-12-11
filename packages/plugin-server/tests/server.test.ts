import { afterEach, describe, expect, test } from 'bun:test';
import { resolve } from 'node:path';
import { EngineRuntime, loadExternalPlugins } from '@bestrp/core';
import { createDbPlugin } from '@bestrp/plugin-db';
import { createWorldPlugin } from '@bestrp/plugin-world';
import { createBranchesPlugin } from '@bestrp/plugin-branches';
import { createModelsPlugin } from '@bestrp/plugin-models';
import { createContextPlugin } from '@bestrp/plugin-context';
import { createMemoryPlugin } from '@bestrp/plugin-memory';
import { createSchedulesPlugin } from '@bestrp/plugin-schedules';
import { createSimulationPlugin } from '@bestrp/plugin-simulation';
import { createServerPlugin, type ServerService } from '../src/index';

const runtimes: EngineRuntime[] = [];

async function bootTestServer() {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);

  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.register(createWorldPlugin());
  await runtime.register(createBranchesPlugin());
  await runtime.register(createModelsPlugin());
  await runtime.register(createContextPlugin());
  await runtime.register(createMemoryPlugin());
  await runtime.register(createSchedulesPlugin());
  await runtime.register(createSimulationPlugin());
  await runtime.register(
    createServerPlugin({
      port: 0,
      host: '127.0.0.1',
      getPluginRecords: () => runtime.getPlugins(),
    }),
  );

  // Also load real external plugins/dice from disk!
  const pluginsDir = resolve(import.meta.dir, '../../../plugins');
  await loadExternalPlugins(runtime, pluginsDir);

  await runtime.start();
  const server = runtime.ctx.reflect.get('server', false) as ServerService;
  return { runtime, server, baseUrl: server.getUrl() };
}

afterEach(async () => {
  while (runtimes.length > 0) {
    await runtimes.pop()!.stop();
  }
});

describe('plugin:server — HTTP/SSE API, Port City bootstrap, branches, Director and secrets vault', () => {
  test('bootstraps Port City, exposes pluggable UI slot, lists external dice plugin and hides secrets', async () => {
    const { server, baseUrl } = await bootTestServer();

    // Before UI plugin mounts, server returns minimal headless fallback
    const noUi = await fetch(`${baseUrl}/`);
    expect(noUi.status).toBe(200);
    expect(await noUi.text()).toContain('BestRP');

    // Mounting a UI provider dynamically replaces `/` without modifying plugin:server!
    server.setUiProvider({
      renderIndexHtml: () => '<!doctype html><html><body>CUSTOM_UI_PLUGIN_OK</body></html>',
    });
    const withUi = await fetch(`${baseUrl}/`);
    expect(await withUi.text()).toContain('CUSTOM_UI_PLUGIN_OK');

    // Bootstrap auto-creates Port City and lists external plugins/dice
    const bootRes = await fetch(`${baseUrl}/api/bootstrap`);
    expect(bootRes.status).toBe(200);
    const boot = (await bootRes.json()) as any;

    expect(boot.story.title).toBe('Портовый город');
    expect(boot.worldState.actors.hero.locationId).toBe('pier');
    expect(boot.plugins.some((p: any) => p.id === 'dice' && p.status === 'active')).toBe(true);
    expect(boot.branches.length).toBeGreaterThanOrEqual(1);
  });

  test('streams SSE turn, runs external plugins/dice, validates movement and enforces branch isolation', async () => {
    const { baseUrl } = await bootTestServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;
    const storyId = boot.story.id as string;
    const mainBranchId = boot.activeBranchId as string;

    // Fork an alternate branch BEFORE moving to tavern
    const forkRes = await fetch(`${baseUrl}/api/stories/${storyId}/branches`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Остался на причале' }),
    });
    expect(forkRes.status).toBe(200);
    const altBranch = (await forkRes.json()) as any;

    // Play a turn on main branch moving to tavern + rolling d20 via external plugins/dice!
    const streamRes = await fetch(`${baseUrl}/api/stories/${storyId}/turn/stream`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        branchId: mainBranchId,
        action: 'Иду в таверну поговорить с Марией',
        rollDice: true,
      }),
    });
    expect(streamRes.status).toBe(200);
    const sseText = await streamRes.text();
    expect(sseText).toContain('event: delta');
    expect(sseText).toContain('event: done');
    expect(sseText).toContain('Бросок d20');

    // Verify main branch moved hero to 'tavern'
    const afterMain = (await (await fetch(`${baseUrl}/api/bootstrap?storyId=${storyId}&branchId=${mainBranchId}`)).json()) as any;
    expect(afterMain.worldState.actors.hero.locationId).toBe('tavern');
    expect(afterMain.lastPromptBreakdown.length).toBeGreaterThan(0);

    // Switch to altBranch -> hero MUST still be at 'pier' (0 leaks!)
    const swRes = await fetch(`${baseUrl}/api/stories/${storyId}/branches/switch`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ branchId: altBranch.branch.id }),
    });
    expect(swRes.status).toBe(200);
    const swData = (await swRes.json()) as any;
    expect(swData.worldState.actors.hero.locationId).toBe('pier');
  });

  test('Director overrides world directly, manages AD-6 facts, and model settings never leak API keys', async () => {
    const { baseUrl } = await bootTestServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as any;
    const storyId = boot.story.id as string;
    const branchId = boot.activeBranchId as string;

    // Director teleports hero directly to unconnected 'citadel'
    const dirMove = await fetch(`${baseUrl}/api/stories/${storyId}/director/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        branchId,
        events: [
          {
            kind: 'move_actor',
            actorId: 'hero',
            locationId: 'citadel',
            allowUnconnected: true,
            reason: 'Режиссёр перенёс сцену',
          },
        ],
      }),
    });
    expect(dirMove.status).toBe(200);
    const moveData = (await dirMove.json()) as any;
    expect(moveData.ok).toBe(true);
    expect(moveData.worldState.actors.hero.locationId).toBe('citadel');

    // Director adds a secret fact known ONLY by 'maria'
    const addFact = await fetch(`${baseUrl}/api/stories/${storyId}/director/facts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        branchId,
        content: 'Секретный ход ведёт из погреба таверны к пирсу',
        isPublic: false,
        holders: ['maria'],
      }),
    });
    expect(addFact.status).toBe(200);
    const factData = (await addFact.json()) as any;
    expect(factData.fact.content).toContain('Секретный ход');

    // Save API key -> must be kept server-side and NEVER returned in JSON!
    const secretKey = 'sk-never-leak-to-browser-987654';
    const saveKey = await fetch(`${baseUrl}/api/settings/models`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        slot: 'writer',
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        apiKey: secretKey,
      }),
    });
    expect(saveKey.status).toBe(200);

    const bootAfterRaw = await (await fetch(`${baseUrl}/api/bootstrap`)).text();
    expect(bootAfterRaw).not.toContain(secretKey);
    const bootAfter = JSON.parse(bootAfterRaw);
    expect(bootAfter.modelSlots.writer.hasApiKey).toBe(true);
    expect(bootAfter.modelSlots.writer.model).toBe('gpt-4o-mini');
  });

  test('Wave 3 HTTP API: /world/advance advances clock, moves NPCs, records off-screen feed entry with $0 LLM cost', async () => {
    const { baseUrl } = await bootTestServer();
    const boot = (await (await fetch(`${baseUrl}/api/bootstrap`)).json()) as {
      story: { id: string };
      activeBranchId: string;
      simulation: { profiles: unknown[] };
    };
    expect(boot.simulation).toBeDefined();
    expect(boot.simulation.profiles.length).toBeGreaterThanOrEqual(3);

    const advRes = await fetch(`${baseUrl}/api/stories/${boot.story.id}/world/advance`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ branchId: boot.activeBranchId, minutes: 120, reason: 'HTTP тест перемотки' }),
    });
    expect(advRes.status).toBe(200);
    const advJson = (await advRes.json()) as {
      ok: boolean;
      result: { llmCalls: number; costUsd: number; moves: unknown[] };
      bootstrap: { turns: Array<{ role: string }> };
    };
    expect(advJson.ok).toBe(true);
    expect(advJson.result.llmCalls).toBe(0);
    expect(advJson.result.costUsd).toBe(0);
    expect(advJson.result.moves.length).toBeGreaterThan(0);
    expect(advJson.bootstrap.turns.some((t) => t.role === 'system')).toBe(true);

    const simRes = (await (
      await fetch(`${baseUrl}/api/stories/${boot.story.id}/simulation?branchId=${boot.activeBranchId}`)
    ).json()) as {
      ok: boolean;
      simulation: { totalTicksRun: number; chronicle: unknown[] };
    };
    expect(simRes.ok).toBe(true);
    expect(simRes.simulation.totalTicksRun).toBeGreaterThan(0);
    expect(simRes.simulation.chronicle.length).toBeGreaterThan(0);
  });
});
