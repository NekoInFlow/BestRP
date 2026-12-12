export type PromptTier = 'immutable_prefix' | 'semi_stable' | 'fresh' | 'control';

export interface PromptMessage {
  readonly role: 'system' | 'user' | 'assistant';
  readonly content: string;
  /** Marks the immutable cache prefix boundary for Anthropic/OpenRouter cache_control. */
  readonly cacheControl?: boolean;
}

export interface PromptBlockBreakdown {
  readonly id: string;
  readonly tier: PromptTier;
  readonly tokens: number;
  readonly included: boolean;
  readonly trimmedReason?: string;
}

export interface CompilePromptInput {
  readonly storyId: string;
  readonly branchId: string;
  readonly maxContextTokens: number;
  readonly maxResponseTokens: number;
  /** Fraction of available budget allowed for mandatory prompts. Default: 0.70 (file 27). */
  readonly mandatoryBudgetRatio?: number;

  // Tier 1: Immutable cache prefix (never changes turn-to-turn -> x3 cache savings, file 29 [З])
  readonly systemMain: string;
  readonly worldInfoBefore?: string;
  readonly characterCards?: string;

  // Tier 2: Semi-stable (changes every N turns / scene switch)
  readonly checkpoints?: readonly string[];
  readonly worldInfoAfter?: readonly string[];

  // Tier 3: Fresh per-turn context
  readonly stateProjection: string;
  readonly recalledFacts?: readonly string[];
  readonly recentHistory?: readonly PromptMessage[];

  // Tier 4: Control prompts — STRICTLY LAST (file 24 §2 [О])
  readonly controlPrompts: string;

  /** Extra fields forwarded to the `turn:before_prompt` Core hook (e.g. rollRequest for plugins/dice). */
  readonly hookExtras?: Record<string, unknown>;
  readonly signal?: AbortSignal;
}

export interface CompiledPrompt {
  readonly messages: PromptMessage[];
  readonly immutablePrefixHash: string;
  readonly totalTokens: number;
  readonly availableBudget: number;
  readonly breakdown: PromptBlockBreakdown[];
}

export class TokenBudgetExceededError extends Error {
  constructor(
    public readonly blockId: string,
    public readonly requiredTokens: number,
    public readonly allowedTokens: number,
  ) {
    super(
      `Mandatory prompt block "${blockId}" exceeds budget (${requiredTokens} > ${allowedTokens} tokens)`,
    );
    this.name = 'TokenBudgetExceededError';
  }
}

export interface ContextService {
  compilePrompt(input: CompilePromptInput): Promise<CompiledPrompt>;
}
