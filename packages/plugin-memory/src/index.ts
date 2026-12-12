import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import { EpistemicMemoryService } from './memory-service';
import type { MemoryService } from './types';

declare module '@bestrp/core' {
  interface BestRPServices {
    memory: MemoryService;
  }
}

export function createMemoryPlugin(): BestRPPlugin {
  return definePlugin({
    manifest: {
      id: 'memory',
      name: 'Долгая память и эпистемика (5 состояний)',
      version: '0.1.0',
      description: 'Изоляция знания по Umwelt (knows/unknown/suspects/false_belief/hides) и ветко-безопасные чекпойнты Pyre.',
      inject: ['db', 'branches'],
    },
    apply(ctx, scope) {
      const service = new EpistemicMemoryService(ctx.db, ctx.branches);
      scope.provide('memory', service);
    },
  });
}

export {
  EpistemicMemoryService,
  minDetailedSummaryChars,
  parseCheckpointSections,
  RECAP_CHAR_BUDGET,
  RECAP_PROMPT_LIMIT,
  renderCheckpointSections,
  selectRecapForPrompt,
  validateDetailedSummary,
} from './memory-service';
export type {
  DetailedSummaryResult,
  HoldsResult,
  MaybeCheckpointInput,
  MemoryService,
  PerspectiveMemoryInput,
  PerspectiveMemoryResult,
  RecallForTurnResult,
  RecordKnowledgeInput,
  SummarizeResult,
} from './types';
