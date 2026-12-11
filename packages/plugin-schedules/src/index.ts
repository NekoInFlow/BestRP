import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import { SchedulesServiceImpl } from './schedules-service';
import type { SchedulesService } from './types';

declare module '@bestrp/core' {
  interface BestRPServices {
    schedules: SchedulesService;
  }
}

export function createSchedulesPlugin(): BestRPPlugin {
  return definePlugin({
    manifest: {
      id: 'schedules',
      name: 'Расписания и маршруты NPC',
      version: '0.1.0',
      description: 'Словарь русского времени, разбор действий, маршруты по графу локаций и суточные распорядки NPC.',
      inject: ['db', 'world'],
    },
    apply(ctx, scope) {
      const service = new SchedulesServiceImpl(ctx.db, ctx.world);
      scope.provide('schedules', service);
    },
  });
}

export { DEFAULT_TIME_DICTIONARY, clockToTotalMinutes, totalMinutesToClock, parseWhen } from './time-parser';
export { parseActionCall } from './action-parser';
export { findLocationPath, resolveLocationByNameOrId } from './pathfinder';
export { SchedulesServiceImpl } from './schedules-service';
export type {
  ActionCall,
  ActorRoutine,
  ParsedTime,
  RoutineSlot,
  ScheduledTask,
  ScheduledTaskStatus,
  ScheduleStepOptions,
  ScheduleStepResult,
  SchedulesService,
  ScheduleTaskInput,
  StepMovementEvent,
  TimeDictionary,
} from './types';
