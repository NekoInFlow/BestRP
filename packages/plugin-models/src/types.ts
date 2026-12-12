export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  readonly role: ChatRole;
  readonly content: string;
  /** Optional cache boundary hint for Claude / OpenRouter prompt caching. */
  readonly cacheControl?: boolean;
}

export interface ModelPricing {
  /** USD per 1,000,000 uncached input tokens. */
  readonly inputPer1M: number;
  /** USD per 1,000,000 cached input tokens. */
  readonly cachedInputPer1M: number;
  /** USD per 1,000,000 output tokens. */
  readonly outputPer1M: number;
}

export type DefaultModelSlot = 'writer' | 'worker';

export interface ModelSlotConfig {
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly model: string;
  readonly defaultTemperature?: number;
  readonly maxOutputTokens?: number;
  readonly pricing?: ModelPricing;
  readonly extraHeaders?: Record<string, string>;
}

export interface TokenUsage {
  readonly promptTokens: number;
  readonly cachedPromptTokens: number;
  readonly completionTokens: number;
}

export type TruncationReason = 'length' | 'stream_aborted';

export interface GenerateRequest {
  readonly slot: string;
  readonly messages: readonly ChatMessage[];
  readonly temperature?: number;
  readonly maxTokens?: number;
  readonly stream?: boolean;
  readonly signal?: AbortSignal;
  readonly onDelta?: (delta: string) => void;
}

export interface GenerateResponse {
  readonly text: string;
  readonly finishReason: string | null;
  readonly truncated: boolean;
  readonly truncationReason?: TruncationReason;
  readonly usage: TokenUsage;
  readonly costUsd: number;
  readonly latencyMs: number;
}

export type ValidationOutcome<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: string[] };

export interface RepairRequest<T> {
  readonly slot: string;
  readonly messages: readonly ChatMessage[];
  readonly playerAction: string;
  readonly stateSummary: string;
  readonly temperature?: number;
  readonly maxTokens?: number;
  readonly signal?: AbortSignal;
  readonly validate: (rawText: string) => ValidationOutcome<T>;
}

export interface RepairResult<T> {
  readonly ok: boolean;
  readonly value?: T;
  readonly rawText: string;
  readonly repaired: boolean;
  readonly attempts: number;
  readonly errors: string[];
  readonly totalCostUsd: number;
  readonly totalUsage: TokenUsage;
}

export interface ModelUsageStats {
  readonly calls: number;
  readonly promptTokens: number;
  readonly cachedPromptTokens: number;
  readonly completionTokens: number;
  readonly totalCostUsd: number;
}

export interface ModelService {
  configureSlot(slot: string, config: ModelSlotConfig): void;
  getSlotConfig(slot: string): Omit<ModelSlotConfig, 'apiKey'> & { hasApiKey: boolean } | undefined;
  listSlots(): string[];
  generate(request: GenerateRequest): Promise<GenerateResponse>;
  generateWithRepair<T>(request: RepairRequest<T>): Promise<RepairResult<T>>;
  getUsageStats(): ModelUsageStats;
}
