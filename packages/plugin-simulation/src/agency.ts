import {
  ACTIVITY_DECAY,
  ACTIVITY_PROMOTE,
  ACTIVITY_RELEGATE,
  AUDITION_PROB,
  BAND_PROGRESS,
  COLLISION_OPPORTUNITY_BONUS,
  DEEP_TIER_CAP,
  DRIVE_MULT,
  GOAL_BASE_DC,
  HEX_DRIFT_MAX_STEP,
  HEX_MAX,
  HEX_MIN,
  KARMA_CAP,
  KARMA_PER_FAIL,
  TIMESKIP_CAP,
  TIMESKIP_K,
  VISIBILITY_RUBRIC,
} from './constants';
import type {
  GoalScale,
  HexAxis,
  NpcGoal,
  NpcProfile,
  OutcomeBand,
  PersonalityHex,
  VisibilityLevel,
} from './types';

export interface DeterministicRng {
  /** Returns float in [0, 1). */
  next(): number;
  /** Returns integer in [1, sides]. */
  d(sides: number): number;
}

/** Deterministic FNV-1a + Mulberry32 PRNG for reproducible replay without LLM calls. */
export function createSeededRng(seedStr: string): DeterministicRng {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    d(sides: number): number {
      return 1 + Math.floor(next() * Math.max(1, sides));
    },
  };
}

/**
 * Logarithmic timeskip tick budget (corpus 11 §3.9):
 * 1h -> 2 ticks, 4h -> 3 ticks, 24h -> 7 ticks, 30 days -> capped at 10 ticks.
 */
export function computeTimeskipTicks(elapsedMinutes: number): number {
  const hours = Math.max(0.25, elapsedMinutes / 60);
  const raw = Math.round(TIMESKIP_K * Math.log2(1 + hours));
  return Math.max(1, Math.min(TIMESKIP_CAP, raw));
}

/**
 * Maps d20 + modifier + karma against fixed GOAL_BASE_DC (10) into 6 outcome bands.
 * Natural 20 or margin >= +7 -> critSuccess; Natural 1 or margin <= -7 -> critFail.
 */
export function rollOutcomeBand(
  d20: number,
  modifier: number,
  karma: number,
  dc = GOAL_BASE_DC,
): OutcomeBand {
  const total = d20 + modifier + karma;
  const margin = total - dc;
  if (d20 >= 20 || margin >= 7) return 'critSuccess';
  if (margin >= 3) return 'success';
  if (margin >= 0) return 'successBut';
  if (d20 <= 1 || margin <= -7) return 'critFail';
  if (margin >= -3) return 'failBut';
  return 'fail';
}

export function getBandVisibility(band: OutcomeBand, scale: GoalScale): VisibilityLevel {
  const bucket: 'med' | 'long' = scale === 'long' ? 'long' : 'med';
  return VISIBILITY_RUBRIC[band][bucket];
}

export function describeBandRu(band: OutcomeBand): string {
  switch (band) {
    case 'critSuccess':
      return 'блестящий прорыв';
    case 'success':
      return 'уверенный шаг';
    case 'successBut':
      return 'успех с осложнением';
    case 'failBut':
      return 'неудача, но с зацепкой';
    case 'fail':
      return 'помеха без результата';
    case 'critFail':
      return 'серьёзный срыв';
  }
}

/**
 * Applies one agency roll to an NPC goal with Karma anti-deadlock guarantee (corpus 11 §3.4).
 * On failure: failStreak++, karma = min(KARMA_CAP, failStreak * KARMA_PER_FAIL).
 * On success (critSuccess/success/successBut): failStreak = 0, karma = 0.
 */
export function advanceGoalWithRoll(
  goal: NpcGoal,
  profile: NpcProfile,
  d20: number,
  bonusModifier = 0,
): { updatedGoal: NpcGoal; band: OutcomeBand; progressDelta: number } {
  const driveVal = Math.max(HEX_MIN, Math.min(HEX_MAX, Math.round(profile.hex.drive)));
  const diligenceVal = Math.max(HEX_MIN, Math.min(HEX_MAX, Math.round(profile.hex.diligence)));
  const modifier = Math.round((driveVal + diligenceVal) / 2) + bonusModifier;
  const band = rollOutcomeBand(d20, modifier, goal.karma, GOAL_BASE_DC);

  const driveMult = DRIVE_MULT[driveVal] ?? 1.0;
  const baseProgress = BAND_PROGRESS[band];
  const progressDelta =
    baseProgress > 0 ? Math.max(1, Math.round(baseProgress * driveMult)) : baseProgress;

  const isSuccess = band === 'critSuccess' || band === 'success' || band === 'successBut';
  const nextFailStreak = isSuccess ? 0 : goal.failStreak + 1;
  const nextKarma = isSuccess ? 0 : Math.min(KARMA_CAP, nextFailStreak * KARMA_PER_FAIL);
  const nextProgress = Math.max(0, Math.min(goal.quota, goal.progress + progressDelta));
  const nextStatus = nextProgress >= goal.quota ? 'completed' : goal.status;

  return {
    updatedGoal: {
      ...goal,
      progress: nextProgress,
      failStreak: nextFailStreak,
      karma: nextKarma,
      status: nextStatus,
    },
    band,
    progressDelta,
  };
}

/**
 * Strict personality drift guard (corpus 11 §3.6):
 * Any |delta| > HEX_DRIFT_MAX_STEP (1) is rejected so character identity is never rewritten.
 */
export function applyHexDrift(
  hex: PersonalityHex,
  axis: HexAxis,
  requestedDelta: number,
): { ok: true; hex: PersonalityHex } | { ok: false; reason: string } {
  if (!Number.isInteger(requestedDelta) || Math.abs(requestedDelta) > HEX_DRIFT_MAX_STEP) {
    return {
      ok: false,
      reason: `Дрейф оси "${axis}" на ${requestedDelta} отклонён: разрешён шаг не более ±${HEX_DRIFT_MAX_STEP}.`,
    };
  }
  const current = hex[axis];
  const next = Math.max(HEX_MIN, Math.min(HEX_MAX, current + requestedDelta));
  return {
    ok: true,
    hex: { ...hex, [axis]: next },
  };
}

const VOICE_GUIDE_RULES: Readonly<Record<HexAxis, { high: string; low: string }>> = {
  drive: {
    high: 'говорит напористо, постоянно подталкивает к действию',
    low: 'речь вялая и уклончивая, избегает инициативы',
  },
  diligence: {
    high: 'выражается точно, методично проверяет детали и сроки',
    low: 'говорит небрежно, перескакивает через мелочи',
  },
  boldness: {
    high: 'держится дерзко и прямо, не боится угроз',
    low: 'осторожничает, оглядывается и смягчает формулировки',
  },
  warmth: {
    high: 'обращается тепло и доверительно, ищет общий язык',
    low: 'без любезностей, сухо и резко держит дистанцию',
  },
  empathy: {
    high: 'чутко считывает настроение собеседника и подбирает слова',
    low: 'игнорирует чужие чувства, судит холодно и утилитарно',
  },
  composure: {
    high: 'сохраняет ледяное спокойствие даже под давлением',
    low: 'речь срывается под стрессом, выдаёт нервозность',
  },
};

/** Maps extreme hex axes (|val| >= 2) into explicit Russian voice cues (corpus 11 §6.2). */
export function buildHexVoiceGuide(actorName: string, hex: PersonalityHex): string[] {
  const cues: string[] = [];
  for (const axis of Object.keys(VOICE_GUIDE_RULES) as HexAxis[]) {
    const val = hex[axis];
    if (val >= 2) {
      cues.push(`${actorName}: ${VOICE_GUIDE_RULES[axis].high}`);
    } else if (val <= -2) {
      cues.push(`${actorName}: ${VOICE_GUIDE_RULES[axis].low}`);
    }
  }
  return cues;
}

/**
 * Selects up to DEEP_TIER_CAP (3) active actors per tick with activity decay (0.5)
 * and AUDITION_PROB (0.15) slot for background NPCs (corpus 11 §3.7).
 */
export function selectActiveActorsForTick(
  profilesMap: Record<string, NpcProfile>,
  rng: DeterministicRng,
): { selectedIds: string[]; updatedProfiles: Record<string, NpcProfile> } {
  const all = Object.values(profilesMap).sort((a, b) => a.actorId.localeCompare(b.actorId));
  const deep = all.filter((p) => p.tier === 'deep');
  const background = all.filter((p) => p.tier === 'background');

  const selected: NpcProfile[] = [];
  for (const p of deep.slice(0, DEEP_TIER_CAP)) {
    selected.push(p);
  }

  // Audition: give a background NPC a chance to step into the spotlight
  if (background.length > 0 && (selected.length < DEEP_TIER_CAP || rng.next() < AUDITION_PROB)) {
    const candidate = background[Math.floor(rng.next() * background.length)]!;
    if (selected.length >= DEEP_TIER_CAP) {
      selected[selected.length - 1] = candidate;
    } else {
      selected.push(candidate);
    }
  }

  const selectedSet = new Set(selected.map((p) => p.actorId));
  const updatedProfiles: Record<string, NpcProfile> = {};

  for (const p of all) {
    const nextActivity = selectedSet.has(p.actorId)
      ? Math.min(5, p.activity + 1)
      : Math.max(0, Number((p.activity - ACTIVITY_DECAY).toFixed(2)));

    let nextTier = p.tier;
    if (nextTier === 'background' && nextActivity >= ACTIVITY_PROMOTE) {
      nextTier = 'deep';
    } else if (nextTier === 'deep' && nextActivity <= ACTIVITY_RELEGATE && deep.length > 1) {
      nextTier = 'background';
    }

    updatedProfiles[p.actorId] = {
      ...p,
      activity: nextActivity,
      tier: nextTier,
    };
  }

  // Enforce hard cap on deep tier count
  const deepAfter = Object.values(updatedProfiles)
    .filter((p) => p.tier === 'deep')
    .sort((a, b) => b.activity - a.activity || a.actorId.localeCompare(b.actorId));
  for (const overflow of deepAfter.slice(DEEP_TIER_CAP)) {
    updatedProfiles[overflow.actorId] = { ...overflow, tier: 'background' };
  }

  return {
    selectedIds: [...selectedSet],
    updatedProfiles,
  };
}

/**
 * Conflict Arbiter for colliding NPC goals (corpus 11 §3.8):
 * Winner gets +COLLISION_OPPORTUNITY_BONUS (3) on their goal roll; loser gets -2.
 */
export function arbitrateGoalCollision(
  goalA: NpcGoal,
  goalB: NpcGoal,
  profileA: NpcProfile,
  profileB: NpcProfile,
  rng: DeterministicRng,
): {
  winnerActorId: string;
  loserActorId: string;
  winnerBonus: number;
  loserPenalty: number;
} {
  const scoreA = rng.d(20) + profileA.hex.boldness + profileA.hex.drive;
  const scoreB = rng.d(20) + profileB.hex.boldness + profileB.hex.drive;
  if (scoreA >= scoreB) {
    return {
      winnerActorId: goalA.actorId,
      loserActorId: goalB.actorId,
      winnerBonus: COLLISION_OPPORTUNITY_BONUS,
      loserPenalty: -2,
    };
  }
  return {
    winnerActorId: goalB.actorId,
    loserActorId: goalA.actorId,
    winnerBonus: COLLISION_OPPORTUNITY_BONUS,
    loserPenalty: -2,
  };
}
