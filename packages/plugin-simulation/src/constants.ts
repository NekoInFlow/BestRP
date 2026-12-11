import type { GoalScale, OutcomeBand, VisibilityLevel } from './types';

/**
 * Proven autonomy constants grounded in corpus 11_РАЗБОР_NARRATIVE_ENGINE.md §3.3 [О].
 * Centralized in one file so balance rules stay transparent and verifiable.
 */
export const DRIVE_MULT: Readonly<Record<number, number>> = {
  [-3]: 0.6,
  [-2]: 0.75,
  [-1]: 0.9,
  [0]: 1.0,
  [1]: 1.15,
  [2]: 1.3,
  [3]: 1.5,
};

/** Karma anti-deadlock ("зависание Алдена", corpus 11 §3.4): +2 per fail, max +6, fixed DC=10. */
export const KARMA_PER_FAIL = 2;
export const KARMA_CAP = 6;
export const GOAL_BASE_DC = 10;

export const BAND_PROGRESS: Readonly<Record<OutcomeBand, number>> = {
  critSuccess: 2,
  success: 1,
  successBut: 1,
  failBut: 0,
  fail: 0,
  critFail: -1,
};

export const QUOTA_HINTS: Readonly<Record<GoalScale, number>> = {
  small: 6,
  med: 10,
  long: 20,
};

/** Logarithmic timeskip budget (corpus 11 §3.9): skipping 30 days stays capped at 10 agency ticks. */
export const TIMESKIP_K = 1.5;
export const TIMESKIP_CAP = 10;

/** Personality drift hard guard (corpus 11 §3.6): max ±1 per event, full rewrite forbidden. */
export const HEX_DRIFT_MAX_STEP = 1;
export const HEX_MIN = -3;
export const HEX_MAX = 3;

/** Deep tier cap & activity decay (corpus 11 §3.7 — includes the 0.5 decay balance fix). */
export const DEEP_TIER_CAP = 3;
export const AUDITION_PROB = 0.15;
export const ACTIVITY_DECAY = 0.5;
export const ACTIVITY_PROMOTE = 3;
export const ACTIVITY_RELEGATE = 0;

/** Goal collision arbiter (corpus 11 §3.8). */
export const COLLISION_TANGLE_PROB = 0.5;
export const COLLISION_OPPORTUNITY_BONUS = 3;

/** Visibility rubric (corpus 11 §3.5): silent minor wins stay hidden for delayed discovery. */
export const VISIBILITY_RUBRIC: Readonly<Record<OutcomeBand, Readonly<Record<'med' | 'long', VisibilityLevel>>>> = {
  critSuccess: { long: 'direct', med: 'direct' },
  critFail: { long: 'direct', med: 'direct' },
  successBut: { long: 'report', med: 'hidden' },
  failBut: { long: 'report', med: 'hidden' },
  success: { long: 'report', med: 'hidden' },
  fail: { long: 'hidden', med: 'hidden' },
};
