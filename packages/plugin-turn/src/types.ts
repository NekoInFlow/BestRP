import type { FactType } from '@bestrp/plugin-db';
import type { CompiledPrompt, PromptMessage } from '@bestrp/plugin-context';
import type { ValidationMode, WorldDeltaEvent } from '@bestrp/plugin-world';

export interface ExtractedFactProposal {
  readonly content: string;
  readonly isPublic?: boolean;
  readonly holders?: readonly string[];
  readonly factType?: FactType;
}

export interface ExecuteTurnInput {
  readonly storyId: string;
  readonly branchId: string;
  readonly action: string;
  readonly systemMain: string;
  readonly worldInfoBefore?: string;
  readonly characterCards?: string;
  readonly checkpoints?: readonly string[];
  readonly worldInfoAfter?: readonly string[];
  readonly recentHistory?: readonly PromptMessage[];
  readonly maxContextTokens?: number;
  readonly maxResponseTokens?: number;
  readonly validatorMode?: ValidationMode;
  readonly rollDice?: boolean;
  readonly signal?: AbortSignal;
  readonly onDelta?: (delta: string) => void;
}

export interface WorkerOutcome {
  readonly status: 'committed' | 'aborted_stale_branch' | 'failed';
  readonly appliedEvents: WorldDeltaEvent[];
  readonly repaired: boolean;
  readonly factsAdded: number;
  readonly factsInvalidated: number;
  readonly factsSkippedAsDuplicate: number;
  readonly errors: string[];
  readonly warnings: string[];
  readonly costUsd: number;
}

export interface ExecuteTurnResult {
  readonly narration: string;
  readonly diceNote?: string;
  readonly writerCostUsd: number;
  readonly compiledPrompt: CompiledPrompt;
  readonly workerPromise: Promise<WorkerOutcome>;
}

/** Сухой прогон «Пульс» (09-PLAN 2.3, приём BabeChat test chat): играем, но не записываем. */
export interface DryRunInput {
  readonly storyId: string;
  readonly branchId: string;
  readonly actions: readonly string[];
  readonly systemMain?: string;
  readonly maxContextTokens?: number;
  readonly maxResponseTokens?: number;
  readonly signal?: AbortSignal;
}

export interface DryRunTurn {
  readonly action: string;
  readonly text: string;
}

export interface DryRunResult {
  readonly ok: boolean;
  /** Почему прогон не состоялся: например, нет подключённой модели. */
  readonly reason?: 'no_model';
  readonly turns: DryRunTurn[];
  /** Замечания простыми словами: «пусто», «повторяется», «никто не говорит». */
  readonly notes: string[];
}

export interface TurnService {
  executeTurn(input: ExecuteTurnInput): Promise<ExecuteTurnResult>;
  dryRun(input: DryRunInput): Promise<DryRunResult>;
}
