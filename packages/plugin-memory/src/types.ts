import type { EpistemicState, FactKnowledgeRecord, FactRecord } from '@bestrp/plugin-db';
import type { BranchCheckpoint, CheckpointSections } from '@bestrp/plugin-branches';

export interface RecordKnowledgeInput {
  readonly storyId: string;
  readonly branchId: string;
  readonly factId: string;
  readonly holderId: string;
  readonly state: EpistemicState;
  readonly sourceHolder?: string;
  readonly sourceEventId?: string;
  readonly contradictsCanon?: boolean;
}

export interface HoldsResult {
  readonly holds: boolean;
  readonly state: EpistemicState;
  readonly sourceHolder: string | null;
  readonly contradictsCanon: boolean;
}

export interface PerspectiveMemoryInput {
  readonly storyId: string;
  readonly branchId: string;
  readonly viewerId: string;
  readonly query: string;
  readonly limit?: number;
}

export interface PerspectiveMemoryResult {
  readonly viewerId: string;
  readonly facts: Array<{ fact: FactRecord; state: EpistemicState; sourceHolder: string | null }>;
  readonly promptLines: string[];
}

export interface DetailedSummaryResult {
  readonly sections: CheckpointSections;
}

export type SummarizeResult = string | DetailedSummaryResult;

export interface MaybeCheckpointInput {
  readonly storyId: string;
  readonly branchId: string;
  readonly everyNTurns: number;
  /** Строка — старый путь (склейка). Объект — сводка из 8 секций NextTavern. */
  readonly summarize: (recentTexts: string[]) => SummarizeResult | Promise<SummarizeResult>;
}

export interface RecallForTurnResult {
  readonly checkpoints: BranchCheckpoint[];
  readonly factLines: string[];
}

export interface ScenePerspectiveInput {
  readonly storyId: string;
  readonly branchId: string;
  readonly actors: ReadonlyArray<{ id: string; name: string }>;
  readonly query: string;
  readonly limitPerActor?: number;
}

export interface MemoryService {
  recordKnowledge(input: RecordKnowledgeInput): FactKnowledgeRecord;
  holds(storyId: string, branchId: string, holderId: string, factId: string): HoldsResult;
  buildPerspectiveMemory(input: PerspectiveMemoryInput): PerspectiveMemoryResult;
  buildScenePerspective(input: ScenePerspectiveInput): string[];
  maybeCreateCheckpoint(input: MaybeCheckpointInput): Promise<BranchCheckpoint | null>;
  recallForTurn(input: PerspectiveMemoryInput): RecallForTurnResult;
}
