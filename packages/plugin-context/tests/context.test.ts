import { afterEach, describe, expect, test } from 'bun:test';
import { resolve } from 'node:path';
import { EngineRuntime, loadExternalPlugins } from '@bestrp/core';
import {
  createContextPlugin,
  TokenBudgetExceededError,
  type ContextService,
} from '../src/index';

const runtimes: EngineRuntime[] = [];

afterEach(async () => {
  while (runtimes.length > 0) {
    await runtimes.pop()!.stop();
  }
});

describe('plugin:context — Cache-stable prompt compiler, 70/25-50-25 budgets, file 24 ordering', () => {
  test('keeps immutable cache prefix byte-identical across turns and places controlPrompts strictly last', async () => {
    const runtime = new EngineRuntime();
    runtimes.push(runtime);
    await runtime.register(createContextPlugin());
    await runtime.start();

    const context = runtime.ctx.reflect.get('context', false) as ContextService;

    const staticBase = {
      maxContextTokens: 4000,
      maxResponseTokens: 600,
      systemMain: 'Ты рассказчик живого мира. Пиши по-русски и строго соблюдай физику мира.',
      worldInfoBefore: 'Портовый город стоит на северном мысу. Закон здесь суров.',
      characterCards: 'Мария — хозяйка таверны. Стражник — охраняет северные ворота.',
      controlPrompts: 'Верни JSON строго по схеме TurnProposal.',
    };

    const turn1 = await context.compilePrompt({
      ...staticBase,
      storyId: 's1',
      branchId: 'main',
      worldInfoAfter: ['Ночью в гавани поднимается туман.'],
      stateProjection: 'Локация: Причал. Часы: День 1, 18:00.',
      recalledFacts: ['Медный ключ у героя.'],
      recentHistory: [{ role: 'user', content: 'Осматриваю причал.' }],
    });

    const turn2 = await context.compilePrompt({
      ...staticBase,
      storyId: 's1',
      branchId: 'main',
      checkpoints: ['Герой прибыл в порт и поговорил со стражником.'],
      worldInfoAfter: ['В таверне полно моряков.'],
      stateProjection: 'Локация: Таверна. Часы: День 1, 19:15.',
      recalledFacts: ['Мария не доверяет советнику Вельду.', 'Медный ключ у героя.'],
      recentHistory: [
        { role: 'user', content: 'Осматриваю причал.' },
        { role: 'assistant', content: 'Волны бьются о сваи.' },
        { role: 'user', content: 'Иду в таверну.' },
      ],
    });

    // Immutable prefix MUST stay 100% byte-identical across turns for x3 prompt caching (file 29 [З])
    expect(turn1.immutablePrefixHash).toBe(turn2.immutablePrefixHash);
    expect(turn1.messages[0]?.content).toBe(turn2.messages[0]?.content);

    // Ordering check (file 24 [О]): worldInfoBefore in prefix[0], controlPrompts STRICTLY LAST!
    expect(turn2.messages[0]?.content).toContain('Портовый город стоит на северном мысу');
    expect(turn2.messages.at(-1)?.content).toBe('Верни JSON строго по схеме TurnProposal.');

    // Itemized breakdown is ready for Director Inspector
    expect(turn2.breakdown.length).toBeGreaterThanOrEqual(5);
    expect(turn2.totalTokens).toBeLessThanOrEqual(3400);
  });

  test('throws TokenBudgetExceededError when mandatory prompts exceed 70% budget (file 24 §1 + file 27)', async () => {
    const runtime = new EngineRuntime();
    runtimes.push(runtime);
    await runtime.register(createContextPlugin());
    await runtime.start();

    const context = runtime.ctx.reflect.get('context', false) as ContextService;

    await expect(
      context.compilePrompt({
        storyId: 's1',
        branchId: 'main',
        maxContextTokens: 400,
        maxResponseTokens: 100, // available = 300, mandatory cap (70%) = 210
        systemMain: 'Длинное правило мира '.repeat(60), // far exceeds 210 RU tokens!
        stateProjection: 'Локация: Причал.',
        controlPrompts: 'Верни JSON.',
      }),
    ).rejects.toBeInstanceOf(TokenBudgetExceededError);
  });

  test('trims older history and excess facts under 25-50-25 quotas while protecting newest checkpoint & newest turns', async () => {
    const runtime = new EngineRuntime();
    runtimes.push(runtime);
    await runtime.register(createContextPlugin());
    await runtime.start();

    const context = runtime.ctx.reflect.get('context', false) as ContextService;

    const compiled = await context.compilePrompt({
      storyId: 's1',
      branchId: 'main',
      maxContextTokens: 900,
      maxResponseTokens: 200, // available = 700
      systemMain: 'Правила мира.',
      stateProjection: 'Локация: Таверна.',
      controlPrompts: 'JSON.',
      checkpoints: [
        'Самый старый чекпойнт: ' + 'описание прошлого '.repeat(25),
        'Свежий чекпойнт: герой передал ключ Марии.',
      ],
      recalledFacts: [
        'Важный факт №1: Мария не доверяет Вельду.',
        'Лишний длинный факт №2: ' + 'второстепенные слухи '.repeat(35),
      ],
      recentHistory: [
        { role: 'user', content: 'Очень старый ход #1: ' + 'подробный текст прошлого '.repeat(45) },
        { role: 'assistant', content: 'Очень старый ответ #1: ' + 'подробный ответ прошлого '.repeat(45) },
        { role: 'user', content: 'Свежий ход игрока: спрашиваю Марию про ключ.' },
      ],
    });

    const fullText = compiled.messages.map((m) => m.content).join('\n');
    // Newest checkpoint (alwaysWholeNewest) and newest user message MUST survive!
    expect(fullText).toContain('Свежий чекпойнт: герой передал ключ Марии.');
    expect(fullText).toContain('Свежий ход игрока: спрашиваю Марию про ключ.');
    // Excess older items were trimmed cleanly and reported in breakdown
    expect(fullText).not.toContain('Самый старый чекпойнт');
    expect(fullText).not.toContain('Лишний длинный факт №2');
    expect(fullText).not.toContain('Очень старый ход #1');
    expect(compiled.breakdown.some((b) => !b.included && b.trimmedReason === 'history_budget')).toBe(true);
    expect(compiled.totalTokens).toBeLessThanOrEqual(700);
  });

  test('runs turn:before_prompt hook so external plugins/dice injects rolls into fresh tier without breaking cache prefix', async () => {
    const runtime = new EngineRuntime();
    runtimes.push(runtime);
    await runtime.register(createContextPlugin());
    const pluginsDir = resolve(import.meta.dir, '../../../plugins');
    await loadExternalPlugins(runtime, pluginsDir);
    await runtime.start();

    const context = runtime.ctx.reflect.get('context', false) as ContextService;

    const base = {
      storyId: 's1',
      branchId: 'main',
      maxContextTokens: 4000,
      maxResponseTokens: 500,
      systemMain: 'Ты рассказчик.',
      stateProjection: 'Локация: Причал.',
      controlPrompts: 'JSON.',
    };

    const withoutRoll = await context.compilePrompt(base);
    const withRoll = await context.compilePrompt({
      ...base,
      hookExtras: { rollRequest: { sides: 20, label: 'Скрытность' } },
    });

    // External dice plugin injected roll line into the fresh prompt block...
    const joined = withRoll.messages.map((m) => m.content).join('\n');
    expect(joined).toContain('[Бросок d20 (Скрытность): выпало ');
    // ...WITHOUT breaking the immutable cache prefix!
    expect(withRoll.immutablePrefixHash).toBe(withoutRoll.immutablePrefixHash);
  });
});
