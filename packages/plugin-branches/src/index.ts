import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import { BranchManagerService } from './branch-service';
import type { BranchService } from './types';

declare module '@bestrp/core' {
  interface BestRPServices {
    branches: BranchService;
  }
}

export function createBranchesPlugin(): BestRPPlugin {
  return definePlugin({
    manifest: {
      id: 'branches',
      name: 'Ветки времени и честный откат',
      version: '0.1.0',
      description: 'Управление ветками, pathHash+contentHash (Pyre) и защита от устаревших фоновых задач.',
      inject: ['db'],
    },
    apply(ctx, scope) {
      const service = new BranchManagerService(ctx.db, scope);
      scope.provide('branches', service);
      scope.onDispose(() => {
        service.dispose();
      });
    },
  });
}

export { BranchManagerService } from './branch-service';
export {
  CHECKPOINT_SECTION_LABELS,
  CHECKPOINT_SECTION_ORDER,
} from './types';
export type {
  BranchCheckpoint,
  CheckpointSectionKey,
  CheckpointSections,
  BranchService,
  ForkBranchInput,
  TaskCommitResult,
  TaskGuard,
} from './types';
