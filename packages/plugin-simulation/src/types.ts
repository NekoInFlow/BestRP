import type { EpistemicState } from '@bestrp/plugin-db';
import type { ActorRoutine, ScheduledTask, StepMovementEvent } from '@bestrp/plugin-schedules';
import type { WorldClock } from '@bestrp/plugin-world';

export type HexAxis = 'drive' | 'diligence' | 'boldness' | 'warmth' | 'empathy' | 'composure';
export type PersonalityHex = Record<HexAxis, number>;

export type OutcomeBand = 'critSuccess' | 'success' | 'successBut' | 'failBut' | 'fail' | 'critFail';
export type GoalScale = 'small' | 'med' | 'long';
export type GoalStatus = 'active' | 'completed' | 'abandoned';
export type VisibilityLevel = 'direct' | 'report' | 'hidden';
export type NpcTier = 'deep' | 'background';

export interface NpcProfile {
  readonly actorId: string;
  readonly hex: PersonalityHex;
  readonly tier: NpcTier;
  readonly activity: number;
  readonly traits: readonly string[];
}

export interface NpcGoal {
  readonly id: string;
  readonly actorId: string;
  readonly title: string;
  readonly scale: GoalScale;
  readonly subjectTag?: string;
  readonly progress: number;
  readonly quota: number;
  readonly failStreak: number;
  readonly karma: number;
  readonly status: GoalStatus;
}

export interface OffscreenEvent {
  readonly id: string;
  readonly atClock: WorldClock;
  readonly totalMinutes: number;
  readonly kind: 'movement' | 'goal_tick' | 'collision' | 'rumor';
  readonly actorIds: readonly string[];
  readonly band?: OutcomeBand;
  readonly visibility: VisibilityLevel;
  readonly summary: string;
  readonly surfacedToPlayer: boolean;
}

export interface RumorSpreadRecord {
  readonly id: string;
  readonly atClock: WorldClock;
  readonly factId: string;
  readonly factExcerpt: string;
  readonly fromActorId: string;
  readonly toActorId: string;
  readonly locationId: string;
  readonly resultingState: EpistemicState;
  readonly distorted: boolean;
  readonly note: string;
}

export interface SimulationState {
  readonly initialized: boolean;
  readonly profiles: Record<string, NpcProfile>;
  readonly goals: NpcGoal[];
  readonly chronicle: OffscreenEvent[];
  readonly rumors: RumorSpreadRecord[];
  readonly totalTicksRun: number;
}

export interface SimulationSnapshot {
  readonly clock: WorldClock;
  readonly profiles: Array<NpcProfile & { actorName: string; locationId: string; locationName: string; voiceCues: string[] }>;
  readonly goals: Array<NpcGoal & { actorName: string }>;
  readonly routines: ActorRoutine[];
  readonly tasks: ScheduledTask[];
  readonly chronicle: OffscreenEvent[];
  readonly rumors: RumorSpreadRecord[];
  readonly totalTicksRun: number;
}

export interface AdvanceWorldOptions {
  readonly reason?: string;
  /** Optional custom PRNG seed suffix for tests. */
  readonly seedSalt?: string;
  /** Force collision check probability (default COLLISION_TANGLE_PROB = 0.5). */
  readonly collisionProb?: number;
}

export interface AdvanceWorldResult {
  readonly previousClock: WorldClock;
  readonly currentClock: WorldClock;
  readonly elapsedMinutes: number;
  readonly ticksExecuted: number;
  readonly llmCalls: 0;
  readonly costUsd: 0;
  readonly moves: StepMovementEvent[];
  readonly newEvents: OffscreenEvent[];
  readonly newRumors: RumorSpreadRecord[];
  readonly warnings: string[];
}

export interface DriftResult {
  readonly ok: boolean;
  readonly profile?: NpcProfile;
  readonly reason?: string;
}

export interface SimulationService {
  ensureInitialized(storyId: string, branchId: string): SimulationState;
  getSnapshot(storyId: string, branchId: string): SimulationSnapshot;

  setActorProfile(storyId: string, branchId: string, profile: NpcProfile): NpcProfile;
  applyPersonalityDrift(
    storyId: string,
    branchId: string,
    actorId: string,
    axis: HexAxis,
    delta: number,
  ): DriftResult;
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
  ): NpcGoal;

  advanceWorld(
    storyId: string,
    branchId: string,
    minutes: number,
    options?: AdvanceWorldOptions,
  ): Promise<AdvanceWorldResult>;

  buildPromptDigest(storyId: string, branchId: string): {
    readonly digestLines: string[];
    readonly voiceGuideLines: string[];
  };

  /** Дайджест «пока тебя не было»: только видимое, не больше семи строк. */
  buildCatchUpDigest(
    storyId: string,
    branchId: string,
    options?: { limit?: number },
  ): { readonly lines: string[]; readonly count: number; readonly hasNews: boolean };

  /** Отметить показанное, чтобы дайджест не повторялся. Возвращает число отмеченных. */
  markCatchUpSeen(storyId: string, branchId: string): number;
}
