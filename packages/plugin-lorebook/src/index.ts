import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import { LorebookServiceImpl } from './lorebook-service';
import type { LorebookService } from './types';

declare module '@bestrp/core' {
  interface BestRPServices {
    lorebook: LorebookService;
  }
}

export function createLorebookPlugin(): BestRPPlugin {
  return definePlugin({
    manifest: {
      id: 'lorebook',
      name: 'Живой Лорбук (World Info)',
      version: '0.1.0',
      description: 'Триггеры по русским корням, 2 дальности (before/after), ограниченная рекурсия и AD-6 фильтр.',
      inject: ['db'],
    },
    apply(ctx, scope) {
      const service = new LorebookServiceImpl(ctx.db);
      scope.provide('lorebook', service);
    },
  });
}

export { LorebookServiceImpl } from './lorebook-service';
export type {
  EvaluateLorebookInput,
  EvaluateLorebookResult,
  LorebookService,
  LoreEntry,
  LorePosition,
  SecondaryKeyLogic,
} from './types';
