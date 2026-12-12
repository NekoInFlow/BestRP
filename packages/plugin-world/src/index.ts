import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import type { WorldService } from './types';
import { EventSourcedWorldService } from './world-service';

declare module '@bestrp/core' {
  interface BestRPServices {
    world: WorldService;
  }
}

export function createWorldPlugin(): BestRPPlugin {
  return definePlugin({
    manifest: {
      id: 'world',
      name: 'Сердце мира и валидатор канона',
      version: '0.1.0',
      description: 'Онтология живого мира, строгий валидатор канона (AD-3) и проекция состояния.',
      inject: ['db'],
    },
    apply(ctx, scope) {
      const service = new EventSourcedWorldService(ctx.db, scope);
      scope.provide('world', service);
    },
  });
}

export { buildStateProjection } from './projection';
export {
  DEFAULT_VALIDATOR_LIMITS,
  advanceClock,
  canonicalJson,
  cloneWorldState,
  isNoopEvent,
  validateAndApplyEvent,
  validateOpeningScene,
  validateWorldState,
} from './validator';
export { EventSourcedWorldService } from './world-service';
export type {
  Actor,
  AddItemEvent,
  AddLocationEvent,
  AddQuestEvent,
  AdjustRelationshipEvent,
  AdjustStatEvent,
  AdvanceTimeEvent,
  ApplyProposalResult,
  ConnectLocationsEvent,
  FlagScalar,
  Item,
  ItemHolderType,
  Location,
  MoveActorEvent,
  OpeningScene,
  ProposalSource,
  ProposeAndApplyInput,
  Quest,
  SetFlagEvent,
  SetOpeningEvent,
  SetQuestStatusEvent,
  StateProjection,
  TransferItemEvent,
  UpdateLocationEvent,
  ValidationMode,
  ValidatorLimits,
  WorldClock,
  WorldDeltaEvent,
  WorldService,
  WorldState,
} from './types';
