import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import { TwoSlotTurnService } from './turn-service';
import type { TurnService } from './types';

declare module '@bestrp/core' {
  interface BestRPServices {
    turn: TurnService;
  }
}

export function createTurnPlugin(): BestRPPlugin {
  return definePlugin({
    manifest: {
      id: 'turn',
      name: '2-слотовый оркестратор хода',
      version: '0.1.0',
      description: 'Писатель стримит прозу сразу, Рабочий в фоне извлекает валидированные дельты и факты под защитой TaskGuard.',
      inject: ['db', 'world', 'branches', 'models', 'context'],
    },
    apply(ctx, scope) {
      const service = new TwoSlotTurnService({
        db: ctx.db,
        world: ctx.world,
        branches: ctx.branches,
        models: ctx.models,
        context: ctx.context,
        scope,
      });
      scope.provide('turn', service);
    },
  });
}

export { TwoSlotTurnService, diagnoseDryTurns, formatOpeningBlock } from './turn-service';
export type {
  DryRunInput,
  DryRunResult,
  DryRunTurn,
  ExecuteTurnInput,
  ExecuteTurnResult,
  ExtractedFactProposal,
  TurnService,
  WorkerOutcome,
} from './types';
