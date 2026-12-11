import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import {
  calculateCostUsd,
  createModelsPlugin,
  estimateTokens,
  type ModelService,
} from '../src/index';

const runtimes: EngineRuntime[] = [];

function sseStreamResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const c of chunks) {
        controller.enqueue(encoder.encode(c));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'content-type': 'text/event-stream' },
  });
}

afterEach(async () => {
  while (runtimes.length > 0) {
    await runtimes.pop()!.stop();
  }
});

describe('plugin:models — OpenAI-compatible 2-slot gateway, SSE guard, 1-shot repair, RU cost', () => {
  test('estimates Russian tokens with ~2.2 chars/token safety margin (file 16 [Р]) and calculates cache savings (file 29 [З])', () => {
    const ruText = 'Мария открыла тяжёлую дубовую дверь таверны и оглядела пустой причал.';
    const enText = 'Maria opened the heavy oak door of the tavern and looked at the empty pier.';

    const ruTokens = estimateTokens(ruText);
    const enTokens = estimateTokens(enText);

    // Russian must be safely estimated higher than naive chars/4 (ruText is 69 chars -> ~31-35 tokens)
    expect(ruTokens).toBeGreaterThanOrEqual(Math.floor(ruText.length / 2.4));
    expect(ruTokens).toBeGreaterThan(enTokens);

    // Sonnet-style pricing from file 29 §1: $2/1M input, $0.10/1M cached, $10/1M output
    const pricing = { inputPer1M: 2.0, cachedInputPer1M: 0.1, outputPer1M: 10.0 };
    const noCache = calculateCostUsd({ promptTokens: 10_000, cachedPromptTokens: 0, completionTokens: 500 }, pricing);
    const withCache = calculateCostUsd({ promptTokens: 10_000, cachedPromptTokens: 8_000, completionTokens: 500 }, pricing);

    expect(withCache).toBeLessThan(noCache * 0.45);
  });

  test('streams writer slot chunks and detects Bun #48008 premature stream close without [DONE]/finish_reason', async () => {
    let call = 0;
    const fakeFetch: typeof fetch = (async () => {
      call++;
      if (call === 1) {
        // Healthy SSE stream
        return sseStreamResponse([
          'data: {"choices":[{"delta":{"content":"Ветер "}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"стих."},"finish_reason":"stop"}]}\n\n',
          'data: {"usage":{"prompt_tokens":120,"completion_tokens":10,"prompt_tokens_details":{"cached_tokens":80}}}\n\n',
          'data: [DONE]\n\n',
        ]);
      }
      // Prematurely severed stream (no finish_reason, no [DONE] — Bun #48008!)
      return sseStreamResponse([
        'data: {"choices":[{"delta":{"content":"Обрезанная фраза..."}}]}\n\n',
      ]);
    }) as unknown as typeof fetch;

    const runtime = new EngineRuntime();
    runtimes.push(runtime);
    await runtime.register(createModelsPlugin({ fetchImpl: fakeFetch }));
    await runtime.start();

    const models = runtime.ctx.reflect.get('models', false) as ModelService;
    models.configureSlot('writer', {
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'sk-test',
      model: 'writer-pro',
      pricing: { inputPer1M: 2, cachedInputPer1M: 0.1, outputPer1M: 10 },
    });

    const deltas: string[] = [];
    const okRes = await models.generate({
      slot: 'writer',
      messages: [{ role: 'user', content: 'Опиши причал' }],
      stream: true,
      onDelta: (d) => deltas.push(d),
    });

    expect(deltas).toEqual(['Ветер ', 'стих.']);
    expect(okRes.text).toBe('Ветер стих.');
    expect(okRes.truncated).toBe(false);
    expect(okRes.usage.cachedPromptTokens).toBe(80);
    expect(okRes.costUsd).toBeGreaterThan(0);

    // Call 2: premature close MUST be flagged as truncated!
    const cutRes = await models.generate({
      slot: 'writer',
      messages: [{ role: 'user', content: 'Ещё раз' }],
      stream: true,
    });
    expect(cutRes.truncated).toBe(true);
    expect(cutRes.truncationReason).toBe('stream_aborted');
  });

  test('generateWithRepair runs at most 1 repair attempt at temp=0.2 (LAE §5.2 [Р])', async () => {
    const capturedBodies: Array<{ temperature?: number; messages: Array<{ content: string }> }> = [];
    let attempt = 0;

    const fakeFetch: typeof fetch = (async (_url: unknown, init?: RequestInit) => {
      attempt++;
      capturedBodies.push(JSON.parse(String(init?.body)));

      const reply =
        attempt === 1
          ? JSON.stringify({ narration: 'Взял меч', events: [{ kind: 'transfer_item', itemId: 'ghost_sword' }] })
          : JSON.stringify({ narration: 'Взял ключ', events: [{ kind: 'transfer_item', itemId: 'copper_key' }] });

      return new Response(
        JSON.stringify({
          choices: [{ message: { content: reply }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 200, completion_tokens: 40 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const runtime = new EngineRuntime();
    runtimes.push(runtime);
    await runtime.register(createModelsPlugin({ fetchImpl: fakeFetch }));
    await runtime.start();

    const models = runtime.ctx.reflect.get('models', false) as ModelService;
    models.configureSlot('worker', {
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'sk-test',
      model: 'worker-fast',
    });

    const result = await models.generateWithRepair<{ narration: string; events: Array<{ itemId: string }> }>({
      slot: 'worker',
      messages: [{ role: 'user', content: 'Беру ключ' }],
      playerAction: 'Беру ключ',
      stateSummary: 'valid items: [copper_key]',
      validate(raw) {
        const parsed = JSON.parse(raw) as { narration: string; events: Array<{ itemId: string }> };
        if (parsed.events[0]?.itemId !== 'copper_key') {
          return { ok: false, errors: ["transfer_item.itemId 'ghost_sword' does not exist"] };
        }
        return { ok: true, value: parsed };
      },
    });

    expect(result.ok).toBe(true);
    expect(result.repaired).toBe(true);
    expect(result.attempts).toBe(2);
    expect(result.value?.events[0]?.itemId).toBe('copper_key');
    expect(capturedBodies[1]?.temperature).toBe(0.2);
    expect(capturedBodies[1]?.messages.at(-1)?.content).toContain("ghost_sword");
    expect(capturedBodies[1]?.messages.at(-1)?.content).toContain('copper_key');
  });

  test('generateWithRepair stops strictly after 1 repair if repair also fails (no infinite loops)', async () => {
    let calls = 0;
    const fakeFetch: typeof fetch = (async () => {
      calls++;
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'not valid json at all' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 50, completion_tokens: 10 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const runtime = new EngineRuntime();
    runtimes.push(runtime);
    await runtime.register(createModelsPlugin({ fetchImpl: fakeFetch }));
    await runtime.start();

    const models = runtime.ctx.reflect.get('models', false) as ModelService;
    models.configureSlot('worker', {
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'sk-test',
      model: 'worker-fast',
    });

    const result = await models.generateWithRepair({
      slot: 'worker',
      messages: [{ role: 'user', content: 'Ход' }],
      playerAction: 'Ход',
      stateSummary: 'state',
      validate: () => ({ ok: false, errors: ['invalid JSON'] }),
    });

    expect(result.ok).toBe(false);
    expect(calls).toBe(2);
    expect(result.attempts).toBe(2);
  });
});
