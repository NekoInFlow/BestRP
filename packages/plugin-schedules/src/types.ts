import type { WorldClock } from '@bestrp/plugin-world';

export interface TimeDictionary {
  readonly nowKeywords: readonly string[];
  readonly relativePrefixes: readonly string[];
  readonly tomorrowPrefixes: readonly string[];
  readonly namedHours: Readonly<Record<string, number>>;
  readonly numberWords: Readonly<Record<string, number>>;
  readonly hourUnits: readonly string[];
  readonly minuteUnits: readonly string[];
  readonly halfHourWords: readonly string[];
}

export interface ParsedTime {
  readonly clock: WorldClock;
  readonly totalMinutes: number;
  readonly matchedRule: string;
}

export interface ActionCall {
  readonly name: string;
  readonly to?: string;
  readonly at?: string;
  readonly target?: string;
  readonly raw: string;
}

export interface RoutineSlot {
  /** Start hour in 0..23 (inclusive). Active until the next slot's startHour (wrapping midnight). */
  readonly startHour: number;
  readonly locationId: string;
  readonly activity: string;
}

export interface ActorRoutine {
  readonly actorId: string;
  readonly slots: readonly RoutineSlot[];
}

export type ScheduledTaskStatus = 'pending' | 'in_progress' | 'completed' | 'failed';

export interface ScheduledTask {
  readonly id: string;
  readonly actorId: string;
  readonly action: 'travel' | 'meet' | 'custom';
  readonly targetLocationId?: string;
  readonly targetActorId?: string;
  readonly dueTotalMinutes: number;
  readonly label: string;
  readonly status: ScheduledTaskStatus;
  readonly createdAtMinutes: number;
}

export interface ScheduleTaskInput {
  readonly id?: string;
  readonly actorId: string;
  readonly action?: 'travel' | 'meet' | 'custom';
  readonly targetLocationId?: string;
  readonly targetLocationQuery?: string;
  readonly targetActorId?: string;
  readonly whenText?: string;
  readonly dueTotalMinutes?: number;
  readonly label: string;
}

export interface StepMovementEvent {
  readonly actorId: string;
  readonly actorName: string;
  readonly fromLocationId: string;
  readonly fromLocationName: string;
  readonly toLocationId: string;
  readonly toLocationName: string;
  readonly atClock: WorldClock;
  readonly reason: string;
  readonly source: 'task' | 'routine';
}

export interface ScheduleStepOptions {
  /** Minutes required to traverse one graph edge (location hop). Default: 30 min. */
  readonly minutesPerHop?: number;
  /** Hard safety cap on total move_actor calls per stepUntil invocation. Default: 64. */
  readonly maxMovesCap?: number;
  /** Optional clock at start of interval (defaults to targetClock - elapsed or current world clock). */
  readonly elapsedMinutes?: number;
}

export interface ScheduleStepResult {
  readonly moves: StepMovementEvent[];
  readonly completedTasks: ScheduledTask[];
  readonly failedTasks: ScheduledTask[];
  readonly warnings: string[];
}

export interface SchedulesService {
  parseWhen(text: string, now: WorldClock, customDict?: Partial<TimeDictionary>): ParsedTime | null;
  parseActionCall(raw: string): ActionCall | null;

  setRoutine(storyId: string, branchId: string, actorId: string, slots: readonly RoutineSlot[]): ActorRoutine;
  getRoutine(storyId: string, branchId: string, actorId: string): ActorRoutine | null;
  listRoutines(storyId: string, branchId: string): ActorRoutine[];

  scheduleTask(storyId: string, branchId: string, input: ScheduleTaskInput): ScheduledTask;
  listTasks(storyId: string, branchId: string): ScheduledTask[];

  stepUntil(
    storyId: string,
    branchId: string,
    targetClock: WorldClock,
    options?: ScheduleStepOptions,
  ): Promise<ScheduleStepResult>;
}
