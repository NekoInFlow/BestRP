import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import { PromptCompilerService } from './compiler';
import type { ContextService } from './types';

declare module '@bestrp/core' {
  interface BestRPServices {
    context: ContextService;
  }
}

export function createContextPlugin(): BestRPPlugin {
  return definePlugin({
    manifest: {
      id: 'context',
      name: 'Конвейер сборки промпта',
      version: '0.1.0',
      description: 'Вечный кэш-префикс (×3 экономия), 2 дальности лора, квоты 70/25-50-25 и controlPrompts в конце.',
    },
    apply(_ctx, scope) {
      const service = new PromptCompilerService(scope);
      scope.provide('context', service);
    },
  });
}

export { PromptCompilerService } from './compiler';
export {
  TokenBudgetExceededError,
  type CompiledPrompt,
  type CompilePromptInput,
  type ContextService,
  type PromptBlockBreakdown,
  type PromptMessage,
  type PromptTier,
} from './types';
