import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import { SimulationServiceImpl } from './simulation-service';
import type { SimulationService } from './types';

declare module '@bestrp/core' {
  interface BestRPServices {
    simulation: SimulationService;
  }
}

export function createSimulationPlugin(): BestRPPlugin {
  return definePlugin({
    manifest: {
      id: 'simulation',
      name: 'Живой мир (автономия, карма и слухи)',
      version: '0.1.0',
      description:
        '6 осей личности и голос NPC, 6 полос исхода, анти-дедлок карма, столкновения целей и AD-6 слухи за кадром без затрат на LLM.',
      inject: ['db', 'world', 'memory', 'schedules'],
    },
    apply(ctx, scope) {
      const service = new SimulationServiceImpl(
        ctx.db,
        ctx.world,
        ctx.memory,
        ctx.schedules,
        scope,
      );
      scope.provide('simulation', service);

      // Inject unseen off-screen digest + on-stage NPC voice guides strictly into tier 'fresh'
      // (below the immutable cache prefix so ×3 prompt cache stays intact!)
      scope.tap<{ promptBlocks?: string[]; [k: string]: unknown }>('turn:before_prompt', {
        priority: 45,
        handler: (payload, hookCtx) => {
          if (!hookCtx.storyId || !hookCtx.branchId) return payload;
          try {
            const { digestLines, voiceGuideLines } = service.buildPromptDigest(
              hookCtx.storyId,
              hookCtx.branchId,
            );
            const blocks = [...(payload.promptBlocks ?? [])];
            if (digestLines.length > 0) {
              blocks.push(`[ЗА КАДРОМ ПРОИЗОШЛО]\n- ${digestLines.join('\n- ')}`);
            }
            if (voiceGuideLines.length > 0) {
              blocks.push(`[МАНЕРА РЕЧИ ПЕРСОНАЖЕЙ НА СЦЕНЕ]\n- ${voiceGuideLines.join('\n- ')}`);
            }
            return { ...payload, promptBlocks: blocks };
          } catch {
            // Never break a turn if story isn't initialized yet
            return payload;
          }
        },
      });
    },
  });
}

export * from './constants';
export {
  advanceGoalWithRoll,
  applyHexDrift,
  arbitrateGoalCollision,
  buildHexVoiceGuide,
  computeTimeskipTicks,
  createSeededRng,
  describeBandRu,
  getBandVisibility,
  rollOutcomeBand,
  selectActiveActorsForTick,
} from './agency';
export { buildDefaultSimulationForWorld } from './defaults';
export {
  buildCatchUpLines,
  CATCH_UP_DIGEST_LIMIT,
  SimulationServiceImpl,
} from './simulation-service';
export type {
  AdvanceWorldOptions,
  AdvanceWorldResult,
  DriftResult,
  GoalScale,
  GoalStatus,
  HexAxis,
  NpcGoal,
  NpcProfile,
  NpcTier,
  OffscreenEvent,
  OutcomeBand,
  PersonalityHex,
  RumorSpreadRecord,
  SimulationService,
  SimulationSnapshot,
  SimulationState,
  VisibilityLevel,
} from './types';
