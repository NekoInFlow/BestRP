import { describe, expect, test } from 'bun:test';
import { resolve } from 'node:path';
import { definePlugin, EngineRuntime, loadExternalPlugins } from '@bestrp/core';
import type { DiceApi } from '../index';

describe('External plugin plugins/dice', () => {
  test('loads from plugins/ directory, exposes dice service, hooks turn and emits dice.rolled', async () => {
    const runtime = new EngineRuntime();
    const pluginsDir = resolve(import.meta.dir, '../..');
    const rolledEvents: Array<{ sides: number; value: number; branchId?: string }> = [];
    let deterministicRoll = 0;

    runtime.bus.on<{ sides: number; value: number }>(
      'dice.rolled',
      (env) => {
        rolledEvents.push({
          sides: env.payload.sides,
          value: env.payload.value,
          branchId: env.branchId,
        });
      },
      'test-observer',
    );

    const report = await loadExternalPlugins(runtime, pluginsDir);

    // Sibling consumer proving external plugin's scope.provide('dice') works via Cordis inject
    await runtime.register(
      definePlugin({
        manifest: {
          id: 'dice-consumer',
          name: 'Dice Consumer',
          version: '0.1.0',
          description: 'Injects dice service from external plugin',
          inject: ['dice'],
        },
        apply(ctx) {
          const dice = (ctx as any).dice as DiceApi;
          deterministicRoll = dice.roll(20, 'test', () => 0.95).value;
        },
      }),
    );

    await runtime.start();

    expect(report.loaded).toContain('dice');
    expect(report.failed).toEqual([]);
    expect(runtime.getPluginStatus('dice')?.status).toBe('active');
    expect(runtime.getPluginStatus('dice-consumer')?.status).toBe('active');
    expect(deterministicRoll).toBe(20);

    // Trigger turn:before_prompt hook with a roll request
    const hookResult = await runtime.bus.runHook(
      'turn:before_prompt',
      {
        promptBlocks: [] as string[],
        rollRequest: { sides: 20, label: 'Проверка ловкости' },
      },
      { source: 'test-world', storyId: 's1', branchId: 'main' },
    );

    expect(hookResult.aborted).toBe(false);
    expect(hookResult.payload.promptBlocks.length).toBe(1);
    expect(hookResult.payload.promptBlocks[0]).toContain('d20');
    expect(rolledEvents.length).toBe(1);
    expect(rolledEvents[0]?.sides).toBe(20);
    expect(rolledEvents[0]?.value).toBeGreaterThanOrEqual(1);
    expect(rolledEvents[0]?.value).toBeLessThanOrEqual(20);
    expect(rolledEvents[0]?.branchId).toBe('main');

    await runtime.stop();
  });
});
