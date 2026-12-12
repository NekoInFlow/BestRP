import { randomUUID } from 'node:crypto';
import type { PluginScope } from '@bestrp/core';
import type { DbService, EpistemicState, FactKnowledgeRecord } from '@bestrp/plugin-db';
import type { MemoryService } from '@bestrp/plugin-memory';
import { clockToTotalMinutes, type SchedulesService } from '@bestrp/plugin-schedules';
import type { WorldClock, WorldService, WorldState } from '@bestrp/plugin-world';
import {
  advanceGoalWithRoll,
  applyHexDrift,
  arbitrateGoalCollision,
  buildHexVoiceGuide,
  computeTimeskipTicks,
  createSeededRng,
  describeBandRu,
  getBandVisibility,
  selectActiveActorsForTick,
  type DeterministicRng,
} from './agency';
import { COLLISION_TANGLE_PROB, QUOTA_HINTS } from './constants';
import { buildDefaultSimulationForWorld } from './defaults';
import type {
  AdvanceWorldOptions,
  AdvanceWorldResult,
  DriftResult,
  GoalScale,
  HexAxis,
  NpcGoal,
  NpcProfile,
  OffscreenEvent,
  RumorSpreadRecord,
  SimulationService,
  SimulationSnapshot,
  SimulationState,
} from './types';

const PLUGIN_ID = 'simulation';
const STATE_KEY = 'state';
const MAX_CHRONICLE_ITEMS = 80;
const MAX_RUMORS_ITEMS = 60;
const MAX_RUMORS_PER_ADVANCE = 6;
const MAX_ADVANCE_MINUTES = 30 * 24 * 60; // 30 days hard safety cap

const SUBJECT_TAG_LABELS_RU: Readonly<Record<string, string>> = {
  port_smuggling: 'контроль над контрабандой в порту',
  sealed_letter: 'судьба запечатанного письма',
  citadel_spy: 'поиск лазутчика в крепости',
  garrison_morale: 'запасы и боевой дух гарнизона',
  station_comms: 'контроль над связью станции',
  sample_k9: 'судьба образца К-9',
  shared_world_interest: 'влияние в этой истории',
};

function formatSubjectTagRu(tag?: string): string {
  if (!tag) return 'влияние';
  return SUBJECT_TAG_LABELS_RU[tag] ?? tag.replaceAll('_', ' ');
}

function formatClock(clock: WorldClock): string {
  const hh = String(clock.hour).padStart(2, '0');
  const mm = String(clock.minute).padStart(2, '0');
  return `День ${clock.day}, ${hh}:${mm}`;
}

/**
 * Дайджест «пока тебя не было» — по правилам видимости Narrative Engine (корпус 11 §3.5):
 * игроку показываются только direct и report, скрытое не утекает никогда.
 * Максимум 7 строк — это не отчёт, а напоминание.
 */
export const CATCH_UP_DIGEST_LIMIT = 7;

export function buildCatchUpLines(
  chronicle: readonly OffscreenEvent[],
  options: { limit?: number } = {},
): string[] {
  const limit = options.limit ?? CATCH_UP_DIGEST_LIMIT;
  return chronicle
    .filter((e) => !e.surfacedToPlayer)
    .filter((e) => e.visibility === 'direct' || e.visibility === 'report')
    .slice(-limit)
    .map((e) => `[${formatClock(e.atClock)}] ${e.summary}`);
}

export class SimulationServiceImpl implements SimulationService {
  constructor(
    private readonly db: DbService,
    private readonly world: WorldService,
    private readonly memory: MemoryService,
    private readonly schedules: SchedulesService,
    private readonly scope: PluginScope,
  ) {}

  ensureInitialized(storyId: string, branchId: string): SimulationState {
    const existing = this.db.getPluginData<SimulationState>(PLUGIN_ID, storyId, branchId, STATE_KEY);
    if (existing && existing.initialized) {
      return existing;
    }

    const worldState = this.world.getWorldState(storyId, branchId);
    const defaults = buildDefaultSimulationForWorld(worldState);

    for (const [actorId, slots] of Object.entries(defaults.routines)) {
      if (!this.schedules.getRoutine(storyId, branchId, actorId)) {
        this.schedules.setRoutine(storyId, branchId, actorId, slots);
      }
    }

    const state: SimulationState = {
      initialized: true,
      profiles: defaults.profiles,
      goals: defaults.goals,
      chronicle: [],
      rumors: [],
      totalTicksRun: 0,
    };
    this.saveState(storyId, branchId, 'simulation.initialized', state);
    return state;
  }

  getSnapshot(storyId: string, branchId: string): SimulationSnapshot {
    const sim = this.ensureInitialized(storyId, branchId);
    const worldState = this.world.getWorldState(storyId, branchId);
    const routines = this.schedules.listRoutines(storyId, branchId);
    const tasks = this.schedules.listTasks(storyId, branchId);

    const profiles = Object.values(sim.profiles)
      .sort((a, b) => a.actorId.localeCompare(b.actorId))
      .map((profile) => {
        const actor = worldState.actors[profile.actorId];
        const loc = actor ? worldState.locations[actor.locationId] : undefined;
        const actorName = actor?.name ?? profile.actorId;
        return {
          ...profile,
          actorName,
          locationId: actor?.locationId ?? '',
          locationName: loc?.name ?? actor?.locationId ?? '—',
          voiceCues: buildHexVoiceGuide(actorName, profile.hex),
        };
      });

    const goals = sim.goals.map((g) => ({
      ...g,
      actorName: worldState.actors[g.actorId]?.name ?? g.actorId,
    }));

    return {
      clock: worldState.clock,
      profiles,
      goals,
      routines,
      tasks,
      chronicle: [...sim.chronicle].reverse(),
      rumors: [...sim.rumors].reverse(),
      totalTicksRun: sim.totalTicksRun,
    };
  }

  setActorProfile(storyId: string, branchId: string, profile: NpcProfile): NpcProfile {
    const sim = this.ensureInitialized(storyId, branchId);
    const nextState: SimulationState = {
      ...sim,
      profiles: { ...sim.profiles, [profile.actorId]: profile },
    };
    this.saveState(storyId, branchId, 'simulation.profile_set', nextState);
    return profile;
  }

  applyPersonalityDrift(
    storyId: string,
    branchId: string,
    actorId: string,
    axis: HexAxis,
    delta: number,
  ): DriftResult {
    const sim = this.ensureInitialized(storyId, branchId);
    const existing = sim.profiles[actorId];
    if (!existing) {
      return { ok: false, reason: `Профиль NPC "${actorId}" не найден.` };
    }

    const drift = applyHexDrift(existing.hex, axis, delta);
    if (!drift.ok) {
      return { ok: false, reason: drift.reason };
    }

    const updated: NpcProfile = { ...existing, hex: drift.hex };
    const nextState: SimulationState = {
      ...sim,
      profiles: { ...sim.profiles, [actorId]: updated },
    };
    this.saveState(storyId, branchId, 'simulation.hex_drift', nextState);
    return { ok: true, profile: updated };
  }

  addGoal(
    storyId: string,
    branchId: string,
    input: {
      id?: string;
      actorId: string;
      title: string;
      scale?: GoalScale;
      subjectTag?: string;
      quota?: number;
    },
  ): NpcGoal {
    const sim = this.ensureInitialized(storyId, branchId);
    const scale: GoalScale = input.scale ?? 'med';
    const goal: NpcGoal = {
      id: input.id ?? randomUUID(),
      actorId: input.actorId,
      title: input.title.trim(),
      scale,
      ...(input.subjectTag ? { subjectTag: input.subjectTag } : {}),
      progress: 0,
      quota: Math.max(1, input.quota ?? QUOTA_HINTS[scale]),
      failStreak: 0,
      karma: 0,
      status: 'active',
    };
    const nextState: SimulationState = {
      ...sim,
      goals: [...sim.goals, goal],
    };
    this.saveState(storyId, branchId, 'simulation.goal_added', nextState);
    return goal;
  }

  async advanceWorld(
    storyId: string,
    branchId: string,
    rawMinutes: number,
    options: AdvanceWorldOptions = {},
  ): Promise<AdvanceWorldResult> {
    const elapsedMinutes = Math.max(1, Math.min(MAX_ADVANCE_MINUTES, Math.round(rawMinutes)));
    let sim = this.ensureInitialized(storyId, branchId);
    const worldBefore = this.world.getWorldState(storyId, branchId);
    const previousClock = worldBefore.clock;
    const warnings: string[] = [];

    // 1. Advance world clock causally through validated plugin:world (chunked at 1440m/day to respect AD-3 limit)
    let remainingMinutes = elapsedMinutes;
    while (remainingMinutes > 0) {
      const chunk = Math.min(1440, remainingMinutes);
      const timeRes = await this.world.proposeAndApply({
        storyId,
        branchId,
        source: 'director',
        mode: 'strict',
        events: [
          {
            kind: 'advance_time',
            minutes: chunk,
            reason: options.reason ?? `Промотка времени (+${chunk} мин)`,
          },
        ],
      });
      if (!timeRes.ok) {
        warnings.push(...timeRes.errors);
        break;
      }
      remainingMinutes -= chunk;
    }

    const worldAfterTime = this.world.getWorldState(storyId, branchId);
    const currentClock = worldAfterTime.clock;
    const currentTotalMinutes = clockToTotalMinutes(currentClock);

    // 2. Step schedules & BFS routes for all NPCs
    const schedRes = await this.schedules.stepUntil(storyId, branchId, currentClock, {
      elapsedMinutes,
    });
    warnings.push(...schedRes.warnings);

    const worldAfterMove = this.world.getWorldState(storyId, branchId);
    const newEvents: OffscreenEvent[] = [];

    for (const mv of schedRes.moves) {
      const playerLocId = worldAfterMove.actors[worldAfterMove.playerActorId]?.locationId;
      const nearPlayer = mv.toLocationId === playerLocId || mv.fromLocationId === playerLocId;
      newEvents.push({
        id: randomUUID(),
        atClock: mv.atClock,
        totalMinutes: clockToTotalMinutes(mv.atClock),
        kind: 'movement',
        actorIds: [mv.actorId],
        visibility: nearPlayer ? 'direct' : 'report',
        summary: `${mv.actorName}: перемещение из «${mv.fromLocationName}» в «${mv.toLocationName}» (${mv.reason}).`,
        surfacedToPlayer: false,
      });
    }

    // 3. Run logarithmic-budget agency ticks (ZERO LLM calls, deterministic PRNG)
    const ticksToRun = computeTimeskipTicks(elapsedMinutes);
    const seed = `${storyId}:${branchId}:${currentTotalMinutes}:${sim.totalTicksRun}:${options.seedSalt ?? ''}`;
    const rng = createSeededRng(seed);
    const collisionProb = options.collisionProb ?? COLLISION_TANGLE_PROB;

    let profiles = { ...sim.profiles };
    let goals = [...sim.goals];

    for (let tick = 0; tick < ticksToRun; tick++) {
      const tickMinuteOffset = Math.round(((tick + 1) / ticksToRun) * elapsedMinutes);
      const tickTotal = clockToTotalMinutes(previousClock) + tickMinuteOffset;
      const tickClock = {
        day: 1 + Math.floor(tickTotal / (24 * 60)),
        hour: Math.floor((tickTotal % (24 * 60)) / 60),
        minute: tickTotal % 60,
      };

      const { selectedIds, updatedProfiles } = selectActiveActorsForTick(profiles, rng);
      profiles = updatedProfiles;

      // Detect goal collisions among selected active goals with matching subjectTag
      const activeGoalsForSelected = goals
        .map((g, idx) => ({ g, idx }))
        .filter(({ g }) => g.status === 'active' && selectedIds.includes(g.actorId));

      const collisionBonuses = new Map<string, number>();
      const collidedPair = this.findCollidingPair(activeGoalsForSelected, worldAfterMove);

      if (collidedPair && rng.next() < collisionProb) {
        const [a, b] = collidedPair;
        const profA = profiles[a.g.actorId];
        const profB = profiles[b.g.actorId];
        if (profA && profB) {
          const outcome = arbitrateGoalCollision(a.g, b.g, profA, profB, rng);
          collisionBonuses.set(outcome.winnerActorId, outcome.winnerBonus);
          collisionBonuses.set(outcome.loserActorId, outcome.loserPenalty);

          const winnerName = worldAfterMove.actors[outcome.winnerActorId]?.name ?? outcome.winnerActorId;
          const loserName = worldAfterMove.actors[outcome.loserActorId]?.name ?? outcome.loserActorId;
          const topicRu = formatSubjectTagRu(a.g.subjectTag);
          newEvents.push({
            id: randomUUID(),
            atClock: tickClock,
            totalMinutes: tickTotal,
            kind: 'collision',
            actorIds: [outcome.winnerActorId, outcome.loserActorId],
            visibility: 'report',
            summary: `Столкновение интересов (${topicRu}): ${winnerName} берёт верх в противостоянии с «${loserName}».`,
            surfacedToPlayer: false,
          });
        }
      }

      // Advance one active goal per selected actor
      const processedActors = new Set<string>();
      for (const { g: goal, idx } of activeGoalsForSelected) {
        if (processedActors.has(goal.actorId)) continue;
        processedActors.add(goal.actorId);

        const profile = profiles[goal.actorId];
        if (!profile) continue;

        const d20 = rng.d(20);
        const bonus = collisionBonuses.get(goal.actorId) ?? 0;
        const { updatedGoal, band } = advanceGoalWithRoll(goal, profile, d20, bonus);
        goals[idx] = updatedGoal;

        const actorName = worldAfterMove.actors[goal.actorId]?.name ?? goal.actorId;
        const completedNow = updatedGoal.status === 'completed' && goal.status !== 'completed';
        const visibility = completedNow ? 'direct' : getBandVisibility(band, goal.scale);

        const summary = completedNow
          ? `${actorName} завершил(а) цель «${goal.title}» (${describeBandRu(band)}).`
          : `${actorName} — цель «${goal.title}»: ${describeBandRu(band)} (${updatedGoal.progress}/${updatedGoal.quota}).`;

        newEvents.push({
          id: randomUUID(),
          atClock: tickClock,
          totalMinutes: tickTotal,
          kind: 'goal_tick',
          actorIds: [goal.actorId],
          band,
          visibility,
          summary,
          surfacedToPlayer: false,
        });
      }
    }

    // 4. Deterministic AD-6 rumor propagation between co-located NPCs
    const newRumors = this.propagateRumors(
      storyId,
      branchId,
      worldAfterMove,
      profiles,
      currentClock,
      rng,
    );

    for (const rumor of newRumors) {
      const fromName = worldAfterMove.actors[rumor.fromActorId]?.name ?? rumor.fromActorId;
      const toName = worldAfterMove.actors[rumor.toActorId]?.name ?? rumor.toActorId;
      const locName = worldAfterMove.locations[rumor.locationId]?.name ?? rumor.locationId;
      newEvents.push({
        id: randomUUID(),
        atClock: currentClock,
        totalMinutes: currentTotalMinutes,
        kind: 'rumor',
        actorIds: [rumor.fromActorId, rumor.toActorId],
        visibility: rumor.distorted ? 'report' : 'hidden',
        summary: `Слух в «${locName}»: ${fromName} передал(а) ${toName} («${rumor.factExcerpt}») — ${rumor.note}`,
        surfacedToPlayer: false,
      });
    }

    // Strict causal chronological ordering
    newEvents.sort((a, b) => a.totalMinutes - b.totalMinutes);

    const nextState: SimulationState = {
      initialized: true,
      profiles,
      goals,
      chronicle: [...sim.chronicle, ...newEvents].slice(-MAX_CHRONICLE_ITEMS),
      rumors: [...sim.rumors, ...newRumors].slice(-MAX_RUMORS_ITEMS),
      totalTicksRun: sim.totalTicksRun + ticksToRun,
    };
    this.saveState(storyId, branchId, 'simulation.advanced', nextState);

    this.scope.emit(
      'simulation.advanced',
      {
        elapsedMinutes,
        ticksExecuted: ticksToRun,
        movesCount: schedRes.moves.length,
        eventsCount: newEvents.length,
        rumorsCount: newRumors.length,
      },
      { storyId, branchId },
    );

    return {
      previousClock,
      currentClock,
      elapsedMinutes,
      ticksExecuted: ticksToRun,
      llmCalls: 0,
      costUsd: 0,
      moves: schedRes.moves,
      newEvents,
      newRumors,
      warnings,
    };
  }

  buildCatchUpDigest(
    storyId: string,
    branchId: string,
    options: { limit?: number } = {},
  ): { readonly lines: string[]; readonly count: number; readonly hasNews: boolean } {
    const sim = this.ensureInitialized(storyId, branchId);
    const lines = buildCatchUpLines(sim.chronicle, options);
    return { lines, count: lines.length, hasNews: lines.length > 0 };
  }

  /** Отметить увиденное, чтобы дайджест не повторялся. Скрытое не трогаем. */
  markCatchUpSeen(storyId: string, branchId: string): number {
    const sim = this.ensureInitialized(storyId, branchId);
    let changed = 0;

    const chronicle = sim.chronicle.map((e) => {
      const visible = e.visibility === 'direct' || e.visibility === 'report';
      if (e.surfacedToPlayer || !visible) return e;
      changed += 1;
      return { ...e, surfacedToPlayer: true };
    });

    if (changed > 0) {
      this.saveState(storyId, branchId, 'simulation.catchup_seen', { ...sim, chronicle });
    }

    return changed;
  }

  buildPromptDigest(storyId: string, branchId: string): {
    readonly digestLines: string[];
    readonly voiceGuideLines: string[];
  } {
    const sim = this.ensureInitialized(storyId, branchId);
    const worldState = this.world.getWorldState(storyId, branchId);
    const playerLocId = worldState.actors[worldState.playerActorId]?.locationId;

    // Surface recent direct & report events (never hidden!)
    const recentVisible = sim.chronicle
      .filter((e) => e.visibility === 'direct' || e.visibility === 'report')
      .slice(-6)
      .map((e) => `[${formatClock(e.atClock)}] ${e.summary}`);

    // Voice guide strictly for NPCs currently sharing the scene with player
    const voiceGuideLines: string[] = [];
    for (const actor of Object.values(worldState.actors)) {
      if (actor.isPlayer || actor.locationId !== playerLocId) continue;
      const profile = sim.profiles[actor.id];
      if (!profile) continue;
      voiceGuideLines.push(...buildHexVoiceGuide(actor.name, profile.hex));
    }

    return {
      digestLines: recentVisible,
      voiceGuideLines,
    };
  }

  private findCollidingPair(
    activeGoals: Array<{ g: NpcGoal; idx: number }>,
    world: WorldState,
  ): [{ g: NpcGoal; idx: number }, { g: NpcGoal; idx: number }] | null {
    for (let i = 0; i < activeGoals.length; i++) {
      for (let j = i + 1; j < activeGoals.length; j++) {
        const a = activeGoals[i]!;
        const b = activeGoals[j]!;
        if (a.g.actorId === b.g.actorId) continue;

        const sameSubject = Boolean(a.g.subjectTag && a.g.subjectTag === b.g.subjectTag);
        const locA = world.actors[a.g.actorId]?.locationId;
        const locB = world.actors[b.g.actorId]?.locationId;
        const coLocated = Boolean(locA && locA === locB);

        if (sameSubject || coLocated) {
          return [a, b];
        }
      }
    }
    return null;
  }

  private propagateRumors(
    storyId: string,
    branchId: string,
    world: WorldState,
    profiles: Record<string, NpcProfile>,
    clock: WorldClock,
    rng: DeterministicRng,
  ): RumorSpreadRecord[] {
    // Group NPCs by current location
    const byLocation = new Map<string, string[]>();
    for (const actor of Object.values(world.actors)) {
      if (actor.isPlayer) continue;
      const list = byLocation.get(actor.locationId) ?? [];
      list.push(actor.id);
      byLocation.set(actor.locationId, list);
    }

    const rumors: RumorSpreadRecord[] = [];

    for (const [locationId, actorIds] of byLocation.entries()) {
      if (actorIds.length < 2) continue;
      actorIds.sort();

      for (const speakerId of actorIds) {
        if (rumors.length >= MAX_RUMORS_PER_ADVANCE) return rumors;

        const speaker = world.actors[speakerId]!;
        const speakerProfile = profiles[speakerId];
        const speakerKnowledge = this.latestKnowledgeByFact(
          this.db.listKnowledgeForViewer(storyId, branchId, speakerId),
        );

        for (const listenerId of actorIds) {
          if (speakerId === listenerId) continue;
          if (rumors.length >= MAX_RUMORS_PER_ADVANCE) return rumors;

          const trust = speaker.relationships[listenerId]?.trust ?? 0;
          if (trust <= -30) continue; // Hostile NPCs don't gossip

          for (const rec of speakerKnowledge.values()) {
            if (rumors.length >= MAX_RUMORS_PER_ADVANCE) return rumors;

            // STRICT AD-6: Secrets marked 'hides' or 'unknown' NEVER propagate!
            if (rec.epistemicState !== 'knows' && rec.epistemicState !== 'suspects') {
              continue;
            }

            // Skip if listener already holds any knowledge about this fact
            const existing = this.memory.holds(storyId, branchId, listenerId, rec.factId);
            if (existing.holds) continue;

            const fact = this.db.getFactById(rec.factId, branchId);
            if (!fact || fact.lifecycle !== 'active') continue;

            // Determine epistemic fidelity along the rumor chain (07 §1 п. 3.1–3.2)
            const isSecondHand =
              (rec.sourceHolder !== null &&
                rec.sourceHolder !== 'self' &&
                rec.sourceHolder !== 'world_init') ||
              rec.epistemicState === 'suspects';
            const lowComposure = (speakerProfile?.hex.composure ?? 0) <= -1;

            let resultingState: EpistemicState = 'suspects';
            let distorted = false;
            let note = 'передано как слух';

            if (isSecondHand && (lowComposure || rng.next() < 0.55)) {
              resultingState = 'false_belief';
              distorted = true;
              note = 'искажено при пересказе (ложное убеждение)';
            } else if (isSecondHand || lowComposure) {
              resultingState = 'suspects';
              note = 'дошло по слухам, требует проверки';
            } else {
              resultingState = 'knows';
              note = 'передано напрямую от очевидца';
            }

            this.memory.recordKnowledge({
              storyId,
              branchId,
              factId: fact.id,
              holderId: listenerId,
              state: resultingState,
              sourceHolder: speakerId,
              contradictsCanon: distorted,
            });

            const excerpt = fact.content.length > 68 ? `${fact.content.slice(0, 68)}…` : fact.content;
            rumors.push({
              id: randomUUID(),
              atClock: clock,
              factId: fact.id,
              factExcerpt: excerpt,
              fromActorId: speakerId,
              toActorId: listenerId,
              locationId,
              resultingState,
              distorted,
              note,
            });

            // At most 1 rumor per pair per advanceWorld tick
            break;
          }
        }
      }
    }

    return rumors;
  }

  private latestKnowledgeByFact(records: FactKnowledgeRecord[]): Map<string, FactKnowledgeRecord> {
    const map = new Map<string, FactKnowledgeRecord>();
    for (const rec of records) {
      const prev = map.get(rec.factId);
      if (
        !prev ||
        rec.learnedAtSeq > prev.learnedAtSeq ||
        (rec.learnedAtSeq === prev.learnedAtSeq && rec.createdAt >= prev.createdAt)
      ) {
        map.set(rec.factId, rec);
      }
    }
    return map;
  }

  private saveState(
    storyId: string,
    branchId: string,
    eventKind: string,
    state: SimulationState,
  ): void {
    const ev = this.db.appendEvent({
      storyId,
      branchId,
      kind: eventKind,
      payload: {
        totalTicksRun: state.totalTicksRun,
        goalsCount: state.goals.length,
        chronicleCount: state.chronicle.length,
        rumorsCount: state.rumors.length,
      },
    });
    this.db.setPluginData({
      pluginId: PLUGIN_ID,
      storyId,
      branchId,
      key: STATE_KEY,
      value: state,
      seq: ev.seq,
    });
  }
}
