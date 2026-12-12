import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import { WizardServiceImpl } from './wizard-service';
import type { WizardService } from './types';

declare module '@bestrp/core' {
  interface BestRPServices {
    wizard: WizardService;
  }
}

export function createWizardPlugin(): BestRPPlugin {
  return definePlugin({
    manifest: {
      id: 'wizard',
      name: 'AI-Мастер Миров',
      version: '0.1.0',
      description: 'Создание готового мира с картой, жителями, лорбуком и тайнами из пресета или 1 фразы идеи (AD-3).',
      inject: ['db', 'world', 'branches', 'lorebook', 'models'],
    },
    apply(ctx, scope) {
      const service = new WizardServiceImpl({
        db: ctx.db,
        world: ctx.world,
        branches: ctx.branches,
        lorebook: ctx.lorebook,
        models: ctx.models,
        scope,
      });
      scope.provide('wizard', service);
    },
  });
}

export { WizardServiceImpl } from './wizard-service';
export { buildOpeningFromBlueprint, buildOpeningScene } from './opening';
export { buildPresetBlueprint, listBuiltinPresets } from './presets';
export type {
  BlueprintFact,
  CreatedWorldResult,
  CreateFromPresetInput,
  GenerateFromIdeaInput,
  WizardPresetSummary,
  WizardService,
  WorldBlueprint,
} from './types';
