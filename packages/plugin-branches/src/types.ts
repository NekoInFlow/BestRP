import type { BranchRecord } from '@bestrp/plugin-db';

export interface ForkBranchInput {
  readonly storyId: string;
  readonly fromBranchId: string;
  readonly atSeq: number;
  readonly name: string;
}

/**
 * Восемь обязательных секций сводки — NextTavern `validateDetailedSummary`
 * (корпус 09 §8.2). Порядок и названия не меняются: это контракт.
 */
export const CHECKPOINT_SECTION_ORDER = [
  'scene',
  'characters',
  'events',
  'relationships',
  'revealed',
  'threads',
  'playerDirection',
  'currentMoment',
] as const;

export type CheckpointSectionKey = (typeof CHECKPOINT_SECTION_ORDER)[number];
export type CheckpointSections = Record<CheckpointSectionKey, string>;

export const CHECKPOINT_SECTION_LABELS: Record<CheckpointSectionKey, string> = {
  scene: 'Сцена и обстановка',
  characters: 'Присутствующие персонажи',
  events: 'Ключевые события',
  relationships: 'Динамика отношений',
  revealed: 'Раскрытая информация',
  threads: 'Открытые нити',
  playerDirection: 'Направление игрока',
  currentMoment: 'Текущий момент',
};

export interface BranchCheckpoint {
  readonly id: string;
  readonly storyId: string;
  readonly branchId: string;
  readonly anchorSeq: number;
  readonly pathHash: string;
  readonly contentHash: string;
  readonly summary: string;
  /** Структурированная сводка (NextTavern, 8 секций). Может отсутствовать у старых записей. */
  readonly sections?: CheckpointSections;
  readonly createdAt: number;
}

export interface TaskCommitResult<T = void> {
  readonly committed: boolean;
  readonly value?: T;
  readonly reason?: 'stale_branch';
}

export interface TaskGuard {
  readonly storyId: string;
  readonly branchId: string;
  readonly generation: number;
  readonly pathHash: string;
  readonly signal: AbortSignal;
  isValid(): boolean;
  commit<T>(fn: () => T | Promise<T>): Promise<TaskCommitResult<T>>;
}

export interface BranchService {
  setActiveBranch(storyId: string, branchId: string): void;
  getActiveBranchId(storyId: string): string | undefined;
  getGeneration(storyId: string): number;

  computePathHash(storyId: string, branchId: string, upToSeq?: number): string;
  computeContentHash(content: string): string;

  forkBranch(input: ForkBranchInput): BranchRecord;
  switchBranch(storyId: string, targetBranchId: string): BranchRecord;
  createTaskGuard(storyId: string, branchId: string): TaskGuard;

  saveCheckpoint(
    storyId: string,
    branchId: string,
    summary: string,
    sections?: CheckpointSections,
  ): BranchCheckpoint;
  listValidCheckpoints(storyId: string, branchId: string): BranchCheckpoint[];
}
