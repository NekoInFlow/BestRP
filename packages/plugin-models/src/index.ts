import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import { OpenAICompatibleModelService, type ModelServiceOptions } from './model-service';
import type { ModelService } from './types';

declare module '@bestrp/core' {
  interface BestRPServices {
    models: ModelService;
  }
}

export function createModelsPlugin(options: ModelServiceOptions = {}): BestRPPlugin {
  return definePlugin({
    manifest: {
      id: 'models',
      name: 'Шлюз облачных и локальных моделей',
      version: '0.1.0',
      description: 'OpenAI-совместимый шлюз на 2+ слота (Писатель/Рабочий), SSE-стриминг, автопочинка и учёт цены на русском.',
    },
    apply(_ctx, scope) {
      const service = new OpenAICompatibleModelService(options);
      scope.provide('models', service);
    },
  });
}

export { calculateCostUsd, estimateMessagesTokens, estimateTokens } from './cost';
export { OpenAICompatibleModelService, type ModelServiceOptions } from './model-service';
export type {
  ChatMessage,
  ChatRole,
  DefaultModelSlot,
  GenerateRequest,
  GenerateResponse,
  ModelPricing,
  ModelService,
  ModelSlotConfig,
  ModelUsageStats,
  RepairRequest,
  RepairResult,
  TokenUsage,
  TruncationReason,
  ValidationOutcome,
} from './types';
