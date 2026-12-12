import { calculateCostUsd, estimateMessagesTokens, estimateTokens } from './cost';
import type {
  ChatMessage,
  GenerateRequest,
  GenerateResponse,
  ModelService,
  ModelSlotConfig,
  ModelUsageStats,
  RepairRequest,
  RepairResult,
  TokenUsage,
  TruncationReason,
} from './types';

export interface ModelServiceOptions {
  readonly fetchImpl?: typeof fetch;
}

const MAX_REPAIR_ERROR_CHARS = 8000;
const REPAIR_TEMPERATURE = 0.2;

/**
 * Universal OpenAI-compatible 2+ slot cloud/local model gateway.
 * Includes Bun #48008 SSE stream truncation detection and LAE 1-shot repair (temp 0.2).
 */
export class OpenAICompatibleModelService implements ModelService {
  private readonly slots = new Map<string, ModelSlotConfig>();
  private readonly fetchImpl: typeof fetch;
  private stats = {
    calls: 0,
    promptTokens: 0,
    cachedPromptTokens: 0,
    completionTokens: 0,
    totalCostUsd: 0,
  };

  constructor(options: ModelServiceOptions = {}) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  configureSlot(slot: string, config: ModelSlotConfig): void {
    this.slots.set(slot, {
      ...config,
      baseUrl: config.baseUrl.replace(/\/+$/, ''),
    });
  }

  getSlotConfig(
    slot: string,
  ): (Omit<ModelSlotConfig, 'apiKey'> & { hasApiKey: boolean }) | undefined {
    const cfg = this.slots.get(slot);
    if (!cfg) return undefined;
    const { apiKey, ...safe } = cfg;
    return { ...safe, hasApiKey: apiKey.trim().length > 0 };
  }

  listSlots(): string[] {
    return [...this.slots.keys()];
  }

  getUsageStats(): ModelUsageStats {
    return { ...this.stats };
  }

  async generate(request: GenerateRequest): Promise<GenerateResponse> {
    const cfg = this.slots.get(request.slot);
    if (!cfg) {
      throw new Error(`Model slot "${request.slot}" is not configured`);
    }

    const startedAt = Date.now();
    const url = `${cfg.baseUrl}/chat/completions`;
    const stream = Boolean(request.stream);

    const supportsAnthropicCache = /claude|anthropic/i.test(cfg.model);
    const wireMessages = request.messages.map((m) => {
      if (supportsAnthropicCache && m.cacheControl) {
        return {
          role: m.role,
          content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }],
        };
      }
      return { role: m.role, content: m.content };
    });

    const body: Record<string, unknown> = {
      model: cfg.model,
      messages: wireMessages,
      temperature: request.temperature ?? cfg.defaultTemperature ?? 0.7,
      stream,
    };

    const maxTokens = request.maxTokens ?? cfg.maxOutputTokens;
    if (maxTokens !== undefined) {
      body.max_tokens = maxTokens;
    }
    if (stream) {
      body.stream_options = { include_usage: true };
    }

    const headers: Record<string, string> = {
      'content-type': 'application/json',
      ...(cfg.extraHeaders ?? {}),
    };
    if (cfg.apiKey.trim().length > 0) {
      headers.authorization = `Bearer ${cfg.apiKey}`;
    }

    const res = await this.fetchImpl(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: request.signal,
    });

    if (!res.ok) {
      const errText = (await res.text().catch(() => '')).slice(0, 500);
      throw new Error(`Model API error (${res.status}) on slot "${request.slot}": ${errText}`);
    }

    const parsed = stream
      ? await this.readSseStream(res, request.messages, request.onDelta)
      : await this.readJsonResponse(res, request.messages);

    const costUsd = calculateCostUsd(parsed.usage, cfg.pricing);
    this.recordUsage(parsed.usage, costUsd);

    return {
      text: parsed.text,
      finishReason: parsed.finishReason,
      truncated: parsed.truncated,
      truncationReason: parsed.truncationReason,
      usage: parsed.usage,
      costUsd,
      latencyMs: Date.now() - startedAt,
    };
  }

  async generateWithRepair<T>(request: RepairRequest<T>): Promise<RepairResult<T>> {
    const first = await this.generate({
      slot: request.slot,
      messages: request.messages,
      temperature: request.temperature,
      maxTokens: request.maxTokens,
      stream: false,
      signal: request.signal,
    });

    const firstErrors: string[] = [];
    if (first.truncated) {
      firstErrors.push(`Response truncated (${first.truncationReason ?? 'unknown'})`);
    } else {
      try {
        const outcome = request.validate(first.text);
        if (outcome.ok) {
          return {
            ok: true,
            value: outcome.value,
            rawText: first.text,
            repaired: false,
            attempts: 1,
            errors: [],
            totalCostUsd: first.costUsd,
            totalUsage: first.usage,
          };
        }
        firstErrors.push(...outcome.errors);
      } catch (err) {
        firstErrors.push(err instanceof Error ? err.message : String(err));
      }
    }

    // LAE §5.2 & §17 [Р]: strictly ONE repair attempt at temp=0.2.
    // On length truncation, do a compact fresh retry instead of feeding back broken truncated JSON!
    const isLengthTruncated = first.truncated && first.truncationReason === 'length';
    const clippedErrors = firstErrors
      .map((e, i) => `${i + 1}. ${e}`)
      .join('\n')
      .slice(0, MAX_REPAIR_ERROR_CHARS);

    const retryMessages: ChatMessage[] = isLengthTruncated
      ? [
          ...(request.messages[0]?.role === 'system' ? [request.messages[0]!] : []),
          {
            role: 'user',
            content: [
              'COMPACT RETRY (previous response exceeded length limit)',
              'Верни максимально краткий валидный JSON строго по схеме, без лишних пояснений.',
              'PLAYER ACTION',
              request.playerAction,
              'CURRENT STATE',
              request.stateSummary,
            ].join('\n\n'),
          },
        ]
      : [
          ...request.messages,
          {
            role: 'user',
            content: [
              'REPAIR REQUEST',
              'Исправь предыдущий ответ строго по правилам формата и валидным ID.',
              'ORIGINAL PLAYER ACTION',
              request.playerAction,
              'ORIGINAL INVALID RESPONSE',
              first.text.slice(0, 6000),
              'VALIDATION ERRORS',
              clippedErrors,
              'CURRENT STATE',
              request.stateSummary,
            ].join('\n\n'),
          },
        ];

    const second = await this.generate({
      slot: request.slot,
      messages: retryMessages,
      temperature: REPAIR_TEMPERATURE,
      maxTokens: request.maxTokens,
      stream: false,
      signal: request.signal,
    });

    const combinedUsage: TokenUsage = {
      promptTokens: first.usage.promptTokens + second.usage.promptTokens,
      cachedPromptTokens: first.usage.cachedPromptTokens + second.usage.cachedPromptTokens,
      completionTokens: first.usage.completionTokens + second.usage.completionTokens,
    };
    const combinedCost = Number((first.costUsd + second.costUsd).toFixed(8));

    if (!second.truncated) {
      try {
        const outcome = request.validate(second.text);
        if (outcome.ok) {
          return {
            ok: true,
            value: outcome.value,
            rawText: second.text,
            repaired: true,
            attempts: 2,
            errors: [],
            totalCostUsd: combinedCost,
            totalUsage: combinedUsage,
          };
        }
        return {
          ok: false,
          rawText: second.text,
          repaired: false,
          attempts: 2,
          errors: outcome.errors,
          totalCostUsd: combinedCost,
          totalUsage: combinedUsage,
        };
      } catch (err) {
        return {
          ok: false,
          rawText: second.text,
          repaired: false,
          attempts: 2,
          errors: [err instanceof Error ? err.message : String(err)],
          totalCostUsd: combinedCost,
          totalUsage: combinedUsage,
        };
      }
    }

    return {
      ok: false,
      rawText: second.text,
      repaired: false,
      attempts: 2,
      errors: [`Repair response truncated (${second.truncationReason ?? 'unknown'})`],
      totalCostUsd: combinedCost,
      totalUsage: combinedUsage,
    };
  }

  private async readJsonResponse(
    res: Response,
    messages: readonly ChatMessage[],
  ): Promise<{
    text: string;
    finishReason: string | null;
    truncated: boolean;
    truncationReason?: TruncationReason;
    usage: TokenUsage;
  }> {
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string }; finish_reason?: string | null }>;
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        prompt_tokens_details?: { cached_tokens?: number };
        prompt_cache_hit_tokens?: number;
      };
    };

    const choice = data.choices?.[0];
    const text = choice?.message?.content ?? '';
    const finishReason = choice?.finish_reason ?? null;
    const truncated = finishReason === 'length';
    const usage = extractUsage(data.usage, messages, text);

    return {
      text,
      finishReason,
      truncated,
      truncationReason: truncated ? 'length' : undefined,
      usage,
    };
  }

  private async readSseStream(
    res: Response,
    messages: readonly ChatMessage[],
    onDelta?: (delta: string) => void,
  ): Promise<{
    text: string;
    finishReason: string | null;
    truncated: boolean;
    truncationReason?: TruncationReason;
    usage: TokenUsage;
  }> {
    if (!res.body) {
      return {
        text: '',
        finishReason: null,
        truncated: true,
        truncationReason: 'stream_aborted',
        usage: extractUsage(undefined, messages, ''),
      };
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let text = '';
    let finishReason: string | null = null;
    let sawDone = false;
    let rawUsage:
      | {
          prompt_tokens?: number;
          completion_tokens?: number;
          prompt_tokens_details?: { cached_tokens?: number };
          prompt_cache_hit_tokens?: number;
        }
      | undefined;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload) continue;
        if (payload === '[DONE]') {
          sawDone = true;
          continue;
        }

        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{
              delta?: { content?: string };
              finish_reason?: string | null;
            }>;
            usage?: typeof rawUsage;
          };
          const choice = parsed.choices?.[0];
          const delta = choice?.delta?.content;
          if (typeof delta === 'string' && delta.length > 0) {
            text += delta;
            onDelta?.(delta);
          }
          if (choice?.finish_reason) {
            finishReason = choice.finish_reason;
          }
          if (parsed.usage) {
            rawUsage = parsed.usage;
          }
        } catch {
          // Ignore malformed keep-alive fragments
        }
      }
    }

    // Bun #48008 guard: stream ended without finish_reason AND without [DONE] -> truncated!
    let truncated = false;
    let truncationReason: TruncationReason | undefined;
    if (finishReason === 'length') {
      truncated = true;
      truncationReason = 'length';
    } else if (!finishReason && !sawDone) {
      truncated = true;
      truncationReason = 'stream_aborted';
    }

    return {
      text,
      finishReason,
      truncated,
      truncationReason,
      usage: extractUsage(rawUsage, messages, text),
    };
  }

  private recordUsage(usage: TokenUsage, costUsd: number): void {
    this.stats.calls += 1;
    this.stats.promptTokens += usage.promptTokens;
    this.stats.cachedPromptTokens += usage.cachedPromptTokens;
    this.stats.completionTokens += usage.completionTokens;
    this.stats.totalCostUsd = Number((this.stats.totalCostUsd + costUsd).toFixed(8));
  }
}

function extractUsage(
  raw:
    | {
        prompt_tokens?: number;
        completion_tokens?: number;
        prompt_tokens_details?: { cached_tokens?: number };
        prompt_cache_hit_tokens?: number;
      }
    | undefined,
  messages: readonly ChatMessage[],
  completionText: string,
): TokenUsage {
  const promptTokens = raw?.prompt_tokens ?? estimateMessagesTokens(messages);
  const completionTokens = raw?.completion_tokens ?? estimateTokens(completionText);
  const cachedPromptTokens =
    raw?.prompt_tokens_details?.cached_tokens ?? raw?.prompt_cache_hit_tokens ?? 0;

  return { promptTokens, cachedPromptTokens, completionTokens };
}
