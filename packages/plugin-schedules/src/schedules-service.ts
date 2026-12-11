import { randomUUID } from 'node:crypto';
import type { DbService } from '@bestrp/plugin-db';
import type { WorldClock, WorldService } from '@bestrp/plugin-world';
import { parseActionCall } from './action-parser';
import { findLocationPath, resolveLocationByNameOrId } from './pathfinder';
import { clockToTotalMinutes, parseWhen, totalMinutesToClock } from './time-parser';
import type {
  ActionCall,
  ActorRoutine,
  ParsedTime,
  RoutineSlot,
  ScheduledTask,
  ScheduleStepOptions,
  ScheduleStepResult,
  SchedulesService,
  ScheduleTaskInput,
  StepMovementEvent,
  TimeDictionary,
} from './types';

const PLUGIN_ID = 'schedules';
const ROUTINES_KEY = 'routines';
const TASKS_KEY = 'tasks';

function pickActiveRoutineSlot(slots: readonly RoutineSlot[], hour: number): RoutineSlot | null {
  if (slots.length === 0) return null;
  const sorted = [...slots].sort((a, b) => a.startHour - b.startHour);
  let chosen = sorted[sorted.length - 1]!;
  for (const slot of sorted) {
    if (slot.startHour <= hour) {
      chosen = slot;
    } else {
      break;
    }
  }
  return chosen;
}

export class SchedulesServiceImpl implements SchedulesService {
  constructor(
    private readonly db: DbService,
    private readonly world: WorldService,
  ) {}

  parseWhen(text: string, now: WorldClock, customDict?: Partial<TimeDictionary>): ParsedTime | null {
    return parseWhen(text, now, customDict);
  }

  parseActionCall(raw: string): ActionCall | null {
    return parseActionCall(raw);
  }

  setRoutine(storyId: string, branchId: string, actorId: string, slots: readonly RoutineSlot[]): ActorRoutine {
    const normalizedSlots: RoutineSlot[] = [...slots]
      .map((s) => ({
        startHour: Math.max(0, Math.min(23, Math.floor(s.startHour))),
        locationId: s.locationId,
        activity: s.activity.trim() || 'по делам',
      }))
      .sort((a, b) => a.startHour - b.startHour);

    const all = this.readRoutinesMap(storyId, branchId);
    const routine: ActorRoutine = { actorId, slots: normalizedSlots };
    all[actorId] = routine;
    const ev = this.db.appendEvent({
      storyId,
      branchId,
      kind: 'schedules.routine_set',
      actorId,
      payload: routine,
    });
    this.db.setPluginData({
      pluginId: PLUGIN_ID,
      storyId,
      branchId,
      key: ROUTINES_KEY,
      value: all,
      seq: ev.seq,
    });
    return routine;
  }

  getRoutine(storyId: string, branchId: string, actorId: string): ActorRoutine | null {
    const all = this.readRoutinesMap(storyId, branchId);
    return all[actorId] ?? null;
  }

  listRoutines(storyId: string, branchId: string): ActorRoutine[] {
    return Object.values(this.readRoutinesMap(storyId, branchId));
  }

  scheduleTask(storyId: string, branchId: string, input: ScheduleTaskInput): ScheduledTask {
    const state = this.world.getWorldState(storyId, branchId);
    const nowTotal = clockToTotalMinutes(state.clock);

    let dueTotalMinutes = input.dueTotalMinutes;
    if (typeof dueTotalMinutes !== 'number') {
      if (input.whenText) {
        const parsed = parseWhen(input.whenText, state.clock);
        if (!parsed) {
          throw new Error(`Не удалось разобрать время задачи: "${input.whenText}"`);
        }
        dueTotalMinutes = parsed.totalMinutes;
      } else {
        dueTotalMinutes = nowTotal;
      }
    }

    let targetLocationId = input.targetLocationId;
    if (!targetLocationId && input.targetLocationQuery) {
      const resolved = resolveLocationByNameOrId(state.locations, input.targetLocationQuery);
      if (resolved) targetLocationId = resolved.id;
    }

    const task: ScheduledTask = {
      id: input.id ?? randomUUID(),
      actorId: input.actorId,
      action: input.action ?? 'travel',
      ...(targetLocationId ? { targetLocationId } : {}),
      ...(input.targetActorId ? { targetActorId: input.targetActorId } : {}),
      dueTotalMinutes,
      label: input.label.trim() || 'запланированное действие',
      status: 'pending',
      createdAtMinutes: nowTotal,
    };

    const tasks = this.listTasks(storyId, branchId);
    this.saveTasks(storyId, branchId, [...tasks, task]);
    return task;
  }

  listTasks(storyId: string, branchId: string): ScheduledTask[] {
    const stored = this.db.getPluginData<ScheduledTask[]>(PLUGIN_ID, storyId, branchId, TASKS_KEY);
    return Array.isArray(stored) ? stored : [];
  }

  async stepUntil(
    storyId: string,
    branchId: string,
    targetClock: WorldClock,
    options: ScheduleStepOptions = {},
  ): Promise<ScheduleStepResult> {
    const minutesPerHop = Math.max(5, options.minutesPerHop ?? 30);
    const maxMovesCap = Math.max(1, options.maxMovesCap ?? 64);

    let state = this.world.getWorldState(storyId, branchId);
    const targetTotal = clockToTotalMinutes(targetClock);
    const currentTotal = clockToTotalMinutes(state.clock);
    const elapsed = Math.max(
      0,
      options.elapsedMinutes ?? Math.max(minutesPerHop, targetTotal - currentTotal),
    );
    const maxHopsPerActor = Math.max(1, Math.floor(elapsed / minutesPerHop));

    const routines = this.readRoutinesMap(storyId, branchId);
    const tasks = [...this.listTasks(storyId, branchId)];
    const moves: StepMovementEvent[] = [];
    const completedTasks: ScheduledTask[] = [];
    const failedTasks: ScheduledTask[] = [];
    const warnings: string[] = [];

    let tasksDirty = false;
    let totalMoves = 0;

    // Stable deterministic actor iteration order
    const npcActors = Object.values(state.actors)
      .filter((a) => !a.isPlayer)
      .sort((a, b) => a.id.localeCompare(b.id));

    for (const actor of npcActors) {
      if (totalMoves >= maxMovesCap) {
        warnings.push(`Достигнут лимит перемещений за тик (${maxMovesCap}).`);
        break;
      }

      // 1. Check highest-priority pending/in_progress task for this actor
      const actorTaskIndices = tasks
        .map((t, idx) => ({ t, idx }))
        .filter(
          ({ t }) =>
            t.actorId === actor.id && (t.status === 'pending' || t.status === 'in_progress'),
        )
        .sort((a, b) => a.t.dueTotalMinutes - b.t.dueTotalMinutes);

      let handledByTask = false;

      for (const { t: task, idx } of actorTaskIndices) {
        const destId = task.targetLocationId;
        if (!destId) {
          if (task.dueTotalMinutes <= targetTotal) {
            const done: ScheduledTask = { ...task, status: 'completed' };
            tasks[idx] = done;
            completedTasks.push(done);
            tasksDirty = true;
          }
          continue;
        }

        const path = findLocationPath(state.locations, actor.locationId, destId);
        if (path === null) {
          const failed: ScheduledTask = { ...task, status: 'failed' };
          tasks[idx] = failed;
          failedTasks.push(failed);
          tasksDirty = true;
          warnings.push(`Нет маршрута для ${actor.name} к локации "${destId}".`);
          continue;
        }

        const etaMinutes = path.length * minutesPerHop;
        const departAt = task.dueTotalMinutes - etaMinutes;
        if (departAt > targetTotal) {
          // Not yet time to leave for this scheduled task
          continue;
        }

        handledByTask = true;
        if (path.length === 0) {
          if (task.dueTotalMinutes <= targetTotal) {
            const done: ScheduledTask = { ...task, status: 'completed' };
            tasks[idx] = done;
            completedTasks.push(done);
            tasksDirty = true;
          }
          break;
        }

        const hopsToTake = Math.min(path.length, maxHopsPerActor, maxMovesCap - totalMoves);
        let currentLocId = actor.locationId;
        let failedMove = false;

        for (let step = 0; step < hopsToTake; step++) {
          const nextLocId = path[step]!;
          const fromLoc = state.locations[currentLocId];
          const toLoc = state.locations[nextLocId];
          const stepClock = totalMinutesToClock(
            Math.min(targetTotal, Math.max(0, targetTotal - (hopsToTake - 1 - step) * minutesPerHop)),
          );
          const reason = `Расписание/задача: ${task.label}`;

          const res = await this.world.proposeAndApply({
            storyId,
            branchId,
            source: 'director',
            mode: 'strict',
            events: [
              {
                kind: 'move_actor',
                actorId: actor.id,
                locationId: nextLocId,
                reason,
              },
            ],
          });

          if (!res.ok) {
            warnings.push(`Не удалось переместить ${actor.name}: ${res.errors.join('; ')}`);
            failedMove = true;
            break;
          }

          totalMoves++;
          moves.push({
            actorId: actor.id,
            actorName: actor.name,
            fromLocationId: currentLocId,
            fromLocationName: fromLoc?.name ?? currentLocId,
            toLocationId: nextLocId,
            toLocationName: toLoc?.name ?? nextLocId,
            atClock: stepClock,
            reason,
            source: 'task',
          });
          currentLocId = nextLocId;
          state = this.world.getWorldState(storyId, branchId);
        }

        if (failedMove) {
          const failed: ScheduledTask = { ...task, status: 'failed' };
          tasks[idx] = failed;
          failedTasks.push(failed);
          tasksDirty = true;
        } else if (currentLocId === destId) {
          const done: ScheduledTask = { ...task, status: 'completed' };
          tasks[idx] = done;
          completedTasks.push(done);
          tasksDirty = true;
        } else if (task.status !== 'in_progress') {
          tasks[idx] = { ...task, status: 'in_progress' };
          tasksDirty = true;
        }

        break;
      }

      if (handledByTask) continue;

      // 2. Otherwise follow daily routine slot for targetClock.hour
      const routine = routines[actor.id];
      if (!routine) continue;
      const slot = pickActiveRoutineSlot(routine.slots, targetClock.hour);
      if (!slot || slot.locationId === actor.locationId) continue;

      const path = findLocationPath(state.locations, actor.locationId, slot.locationId);
      if (!path || path.length === 0) continue;

      const hopsToTake = Math.min(path.length, maxHopsPerActor, maxMovesCap - totalMoves);
      let currentLocId = actor.locationId;

      for (let step = 0; step < hopsToTake; step++) {
        const nextLocId = path[step]!;
        const fromLoc = state.locations[currentLocId];
        const toLoc = state.locations[nextLocId];
        const stepClock = totalMinutesToClock(
          Math.min(targetTotal, Math.max(0, targetTotal - (hopsToTake - 1 - step) * minutesPerHop)),
        );
        const reason = `Распорядок дня: ${slot.activity}`;

        const res = await this.world.proposeAndApply({
          storyId,
          branchId,
          source: 'director',
          mode: 'strict',
          events: [
            {
              kind: 'move_actor',
              actorId: actor.id,
              locationId: nextLocId,
              reason,
            },
          ],
        });

        if (!res.ok) {
          warnings.push(`Сбой распорядка для ${actor.name}: ${res.errors.join('; ')}`);
          break;
        }

        totalMoves++;
        moves.push({
          actorId: actor.id,
          actorName: actor.name,
          fromLocationId: currentLocId,
          fromLocationName: fromLoc?.name ?? currentLocId,
          toLocationId: nextLocId,
          toLocationName: toLoc?.name ?? nextLocId,
          atClock: stepClock,
          reason,
          source: 'routine',
        });
        currentLocId = nextLocId;
        state = this.world.getWorldState(storyId, branchId);
      }
    }

    if (tasksDirty) {
      this.saveTasks(storyId, branchId, tasks);
    }

    return { moves, completedTasks, failedTasks, warnings };
  }

  private readRoutinesMap(storyId: string, branchId: string): Record<string, ActorRoutine> {
    const stored = this.db.getPluginData<Record<string, ActorRoutine>>(
      PLUGIN_ID,
      storyId,
      branchId,
      ROUTINES_KEY,
    );
    return stored && typeof stored === 'object' ? { ...stored } : {};
  }

  private saveTasks(storyId: string, branchId: string, tasks: ScheduledTask[]): void {
    const ev = this.db.appendEvent({
      storyId,
      branchId,
      kind: 'schedules.tasks_updated',
      payload: { count: tasks.length },
    });
    this.db.setPluginData({
      pluginId: PLUGIN_ID,
      storyId,
      branchId,
      key: TASKS_KEY,
      value: tasks,
      seq: ev.seq,
    });
  }
}
