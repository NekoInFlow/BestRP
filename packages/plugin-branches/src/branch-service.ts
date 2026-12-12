import type { PluginScope } from '@bestrp/core';
import type { BranchRecord, DbService } from '@bestrp/plugin-db';
import type {
  BranchCheckpoint,
  BranchService,
  ForkBranchInput,
  TaskCommitResult,
  TaskGuard,
} from './types';

interface StoryActiveState {
  branchId: string;
  generation: number;
  controller: AbortController;
}

const CHECKPOINTS_PLUGIN_ID = 'branches';
const CHECKPOINTS_KEY_PREFIX = 'checkpoints:';
/** Pyre `_kMaxRetainedCheckpoints = 60`: на диске держим 60, в промпт уходит 5. */
const MAX_RETAINED_CHECKPOINTS = 60;

/**
 * Branch Rollback R&D Spike implementation:
 * - Pyre-style prefix-preserving pathHash + SHA-256 contentHash (file 17 [О])
 * - Generation counter + AbortController blocking stale background workers (file 25 §77, §84 [О])
 */
export class BranchManagerService implements BranchService {
  private readonly activeByStory = new Map<string, StoryActiveState>();

  constructor(
    private readonly db: DbService,
    private readonly scope: PluginScope,
  ) {}

  setActiveBranch(storyId: string, branchId: string): void {
    const branch = this.db.getBranch(branchId);
    if (!branch || branch.storyId !== storyId) {
      throw new Error(`Branch "${branchId}" does not belong to story "${storyId}"`);
    }

    const prev = this.activeByStory.get(storyId);
    if (prev) {
      prev.controller.abort('branch_switched');
    }

    this.activeByStory.set(storyId, {
      branchId,
      generation: (prev?.generation ?? 0) + 1,
      controller: new AbortController(),
    });
  }

  getActiveBranchId(storyId: string): string | undefined {
    return this.activeByStory.get(storyId)?.branchId;
  }

  getGeneration(storyId: string): number {
    return this.activeByStory.get(storyId)?.generation ?? 0;
  }

  computePathHash(storyId: string, branchId: string, upToSeq?: number): string {
    const events = this.db.listEvents(storyId, branchId);
    const filtered = upToSeq === undefined ? events : events.filter((e) => e.seq <= upToSeq);
    return filtered.map((e) => `${e.branchId}:${e.seq}:${e.id}`).join('|');
  }

  computeContentHash(content: string): string {
    const hasher = new Bun.CryptoHasher('sha256');
    hasher.update(content);
    return hasher.digest('hex');
  }

  forkBranch(input: ForkBranchInput): BranchRecord {
    const parent = this.db.getBranch(input.fromBranchId);
    if (!parent || parent.storyId !== input.storyId) {
      throw new Error(`Parent branch "${input.fromBranchId}" not found for story "${input.storyId}"`);
    }

    const pathHash = this.computePathHash(input.storyId, input.fromBranchId, input.atSeq);
    const created = this.db.createBranch({
      storyId: input.storyId,
      name: input.name,
      parentBranchId: input.fromBranchId,
      forkSeq: input.atSeq,
      pathHash,
    });

    void this.scope.emit(
      'branch.forked',
      { branchId: created.id, parentBranchId: input.fromBranchId, forkSeq: input.atSeq },
      { storyId: input.storyId, branchId: created.id },
    );

    return created;
  }

  switchBranch(storyId: string, targetBranchId: string): BranchRecord {
    const target = this.db.getBranch(targetBranchId);
    if (!target || target.storyId !== storyId) {
      throw new Error(`Target branch "${targetBranchId}" not found for story "${storyId}"`);
    }

    const prevBranchId = this.activeByStory.get(storyId)?.branchId;
    this.setActiveBranch(storyId, targetBranchId);

    void this.scope.emit(
      'branch.switched',
      { fromBranchId: prevBranchId ?? null, toBranchId: targetBranchId },
      { storyId, branchId: targetBranchId },
    );

    return target;
  }

  createTaskGuard(storyId: string, branchId: string): TaskGuard {
    let active = this.activeByStory.get(storyId);
    if (!active) {
      this.setActiveBranch(storyId, branchId);
      active = this.activeByStory.get(storyId)!;
    }

    const capturedBranchId = branchId;
    const capturedGeneration = active.generation;
    const capturedPathHash = this.computePathHash(storyId, branchId);
    const signal = active.controller.signal;

    const isValid = (): boolean => {
      const current = this.activeByStory.get(storyId);
      if (!current) return false;
      if (signal.aborted) return false;
      return current.branchId === capturedBranchId && current.generation === capturedGeneration;
    };

    return {
      storyId,
      branchId: capturedBranchId,
      generation: capturedGeneration,
      pathHash: capturedPathHash,
      signal,
      isValid,
      async commit<T>(fn: () => T | Promise<T>): Promise<TaskCommitResult<T>> {
        if (!isValid()) {
          return { committed: false, reason: 'stale_branch' };
        }
        const value = await fn();
        return { committed: true, value };
      },
    };
  }

  saveCheckpoint(
    storyId: string,
    branchId: string,
    summary: string,
    sections?: BranchCheckpoint['sections'],
  ): BranchCheckpoint {
    const branch = this.db.getBranch(branchId);
    if (!branch || branch.storyId !== storyId) {
      throw new Error(`Branch "${branchId}" not found for story "${storyId}"`);
    }

    const pathHash = this.computePathHash(storyId, branchId);
    const contentHash = this.computeContentHash(summary);
    const cp: BranchCheckpoint = {
      id: crypto.randomUUID(),
      storyId,
      branchId,
      anchorSeq: branch.headSeq,
      pathHash,
      contentHash,
      summary,
      ...(sections ? { sections } : {}),
      createdAt: Date.now(),
    };

    const key = `${CHECKPOINTS_KEY_PREFIX}${branchId}`;
    const existing =
      this.db.getPluginData<BranchCheckpoint[]>(CHECKPOINTS_PLUGIN_ID, storyId, branchId, key) ?? [];
    const retained = [...existing, cp]
      .sort((a, b) => a.anchorSeq - b.anchorSeq || a.createdAt - b.createdAt)
      .slice(-MAX_RETAINED_CHECKPOINTS);

    this.db.setPluginData({
      pluginId: CHECKPOINTS_PLUGIN_ID,
      storyId,
      branchId,
      key,
      value: retained,
      seq: branch.headSeq,
    });

    return cp;
  }

  listValidCheckpoints(storyId: string, branchId: string): BranchCheckpoint[] {
    const currentPathHash = this.computePathHash(storyId, branchId);
    const ancestry = this.db.getBranchAncestry(branchId);
    const collected: BranchCheckpoint[] = [];

    // Walk ancestor branches oldest -> newest and keep ONLY checkpoints valid for current pathHash
    for (const slice of [...ancestry].reverse()) {
      const key = `${CHECKPOINTS_KEY_PREFIX}${slice.branchId}`;
      const list =
        this.db.getPluginData<BranchCheckpoint[]>(
          CHECKPOINTS_PLUGIN_ID,
          storyId,
          slice.branchId,
          key,
        ) ?? [];

      for (const cp of list) {
        if (cp.anchorSeq <= slice.maxSeq && isPathPrefix(currentPathHash, cp.pathHash)) {
          collected.push(cp);
        }
      }
    }

    return collected;
  }

  dispose(): void {
    for (const st of this.activeByStory.values()) {
      st.controller.abort('runtime_stopped');
    }
    this.activeByStory.clear();
  }
}

function isPathPrefix(currentPathHash: string, checkpointPathHash: string): boolean {
  if (checkpointPathHash.length === 0) return true;
  if (currentPathHash === checkpointPathHash) return true;
  return currentPathHash.startsWith(`${checkpointPathHash}|`);
}
