import type { BranchRecord } from '@bestrp/plugin-db';

export interface ForkBranchInput {
  readonly storyId: string;
  readonly fromBranchId: string;
  readonly atSeq: number;
  readonly name: string;
}

export interface BranchCheckpoint {
  readonly id: string;
  readonly storyId: string;
  readonly branchId: string;
  readonly anchorSeq: number;
  readonly pathHash: string;
  readonly contentHash: string;
  readonly summary: string;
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

  saveCheckpoint(storyId: string, branchId: string, summary: string): BranchCheckpoint;
  listValidCheckpoints(storyId: string, branchId: string): BranchCheckpoint[];
}
