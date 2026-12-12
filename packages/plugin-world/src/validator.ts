import type {
  AddActorEvent,
  AddItemEvent,
  AddLocationEvent,
  AddQuestEvent,
  AdjustRelationshipEvent,
  AdjustStatEvent,
  AdvanceTimeEvent,
  FlagScalar,
  ItemHolderType,
  MoveActorEvent,
  OpeningScene,
  ProposalSource,
  SetFlagEvent,
  SetOpeningEvent,
  SetQuestStatusEvent,
  ConnectLocationsEvent,
  TransferItemEvent,
  UpdateLocationEvent,
  ValidatorLimits,
  WorldClock,
  WorldDeltaEvent,
  WorldState,
} from './types';

export const DEFAULT_VALIDATOR_LIMITS: ValidatorLimits = {
  statDeltaLimit: 50,
  minStat: 0,
  maxStat: 1000,
  relDeltaLimit: 25,
  minRel: -100,
  maxRel: 100,
  maxEventsPerTurn: 20,
};

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

const ALLOWED_KEYS: Record<WorldDeltaEvent['kind'], readonly string[]> = {
  move_actor: ['kind', 'actorId', 'locationId', 'allowUnconnected', 'reason'],
  transfer_item: ['kind', 'itemId', 'holderType', 'holderId', 'reason'],
  set_flag: ['kind', 'key', 'value', 'reason'],
  adjust_stat: ['kind', 'actorId', 'stat', 'delta', 'appliedDelta', 'reason'],
  adjust_relationship: [
    'kind',
    'sourceActorId',
    'targetActorId',
    'dimension',
    'delta',
    'appliedDelta',
    'reason',
  ],
  set_quest_status: ['kind', 'questId', 'status', 'reason'],
  advance_time: ['kind', 'minutes', 'reason'],
  add_actor: ['kind', 'actorId', 'name', 'locationId', 'description', 'stats', 'reason'],
  add_location: ['kind', 'locationId', 'name', 'description', 'connections', 'reason'],
  update_location: ['kind', 'locationId', 'name', 'description', 'reason'],
  connect_locations: ['kind', 'fromId', 'toId', 'reason'],
  add_item: ['kind', 'itemId', 'name', 'description', 'holderType', 'holderId', 'reason'],
  add_quest: [
    'kind',
    'questId',
    'name',
    'description',
    'status',
    'allowedStatuses',
    'reason',
  ],
  set_opening: [
    'kind',
    'locationId',
    'clock',
    'presentActorIds',
    'hooks',
    'firstLine',
    'reason',
  ],
};

const STRUCTURAL_KINDS: ReadonlySet<string> = new Set([
  'add_location',
  'update_location',
  'connect_locations',
  'add_item',
  'add_quest',
  'set_opening',
]);

/** Пределы длины текстов мира: чтобы «место на 40 000 символов» не ломало промпт. */
const MAX_NAME_CHARS = 200;
const MAX_DESCRIPTION_CHARS = 2000;

const DEFAULT_QUEST_STATUSES = ['active', 'completed', 'failed'] as const;

/** Deterministic key-sorted JSON serialization (LAE §2.2 [Р]). */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortDeep(value));
}

function sortDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = sortDeep((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

export function cloneWorldState(state: WorldState): WorldState {
  return structuredClone(state);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isValidClock(clock: unknown): clock is WorldClock {
  if (!clock || typeof clock !== 'object') return false;
  const c = clock as Record<string, unknown>;
  return (
    Number.isInteger(c.day) &&
    (c.day as number) >= 1 &&
    Number.isInteger(c.hour) &&
    (c.hour as number) >= 0 &&
    (c.hour as number) <= 23 &&
    Number.isInteger(c.minute) &&
    (c.minute as number) >= 0 &&
    (c.minute as number) <= 59
  );
}

/**
 * Проверяет стартовую сцену (09-PLAN 2.2): место существует, время корректно,
 * присутствующие — настоящие жители, крючков 1–3, первая строка не пустая.
 */
export function validateOpeningScene(
  state: WorldState,
  raw: unknown,
): { ok: true; value: OpeningScene } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'opening: must be a plain object' };
  }
  const o = raw as Record<string, unknown>;

  const locationId = o.locationId;
  if (typeof locationId !== 'string' || !state.locations[locationId]) {
    return { ok: false, error: `opening: location "${String(locationId)}" does not exist` };
  }
  if (!isValidClock(o.clock)) {
    return { ok: false, error: 'opening: invalid clock' };
  }

  const rawPresent = o.presentActorIds === undefined ? [] : o.presentActorIds;
  if (!Array.isArray(rawPresent)) {
    return { ok: false, error: 'opening: presentActorIds must be an array' };
  }
  const presentActorIds: string[] = [];
  for (const id of rawPresent) {
    if (typeof id !== 'string' || !state.actors[id]) {
      return { ok: false, error: `opening: actor "${String(id)}" does not exist` };
    }
    if (!presentActorIds.includes(id)) presentActorIds.push(id);
  }

  const rawHooks = o.hooks === undefined ? [] : o.hooks;
  if (!Array.isArray(rawHooks)) {
    return { ok: false, error: 'opening: hooks must be an array of strings' };
  }
  const hooks: string[] = [];
  for (const hook of rawHooks) {
    if (typeof hook !== 'string' || hook.trim().length === 0) {
      return { ok: false, error: 'opening: every hook must be a non-empty string' };
    }
    if (hook.trim().length > MAX_NAME_CHARS) {
      return { ok: false, error: `opening: hook must be <= ${MAX_NAME_CHARS} chars` };
    }
    hooks.push(hook.trim());
  }
  if (hooks.length < 1 || hooks.length > 3) {
    return { ok: false, error: 'opening: needs 1..3 hooks' };
  }

  const firstLine = typeof o.firstLine === 'string' ? o.firstLine.trim() : '';
  if (firstLine.length === 0 || firstLine.length > MAX_DESCRIPTION_CHARS) {
    return {
      ok: false,
      error: `opening: firstLine must be 1..${MAX_DESCRIPTION_CHARS} chars`,
    };
  }

  return {
    ok: true,
    value: {
      locationId,
      clock: {
        day: o.clock.day,
        hour: o.clock.hour,
        minute: o.clock.minute,
      },
      presentActorIds,
      hooks,
      firstLine,
    },
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function advanceClock(clock: WorldClock, minutes: number): WorldClock {
  const total = clock.hour * 60 + clock.minute + minutes;
  const addedDays = Math.floor(total / 1440);
  const rem = ((total % 1440) + 1440) % 1440;
  return {
    day: clock.day + addedDays,
    hour: Math.floor(rem / 60),
    minute: rem % 60,
  };
}

/** Full state invariant check called BEFORE and AFTER every event (LAE §4.1 [Р]). */
export function validateWorldState(
  state: WorldState,
  limits: ValidatorLimits = DEFAULT_VALIDATOR_LIMITS,
): string[] {
  const errors: string[] = [];

  if (state.schemaVersion !== 1) {
    errors.push(`Unsupported schemaVersion: ${String(state.schemaVersion)}`);
  }

  if (!isValidClock(state.clock)) {
    errors.push('Invalid world clock');
  }

  if (state.opening !== undefined) {
    const opening = validateOpeningScene(state, state.opening);
    if (!opening.ok) errors.push(opening.error);
  }

  const player = state.actors[state.playerActorId];
  if (!player || !player.isPlayer) {
    errors.push(`Player actor "${state.playerActorId}" missing or isPlayer !== true`);
  }

  for (const [key, loc] of Object.entries(state.locations)) {
    if (loc.id !== key) errors.push(`Location key "${key}" does not match id "${loc.id}"`);
    for (const conn of loc.connections) {
      if (!state.locations[conn]) {
        errors.push(`Location "${loc.id}" connects to non-existent location "${conn}"`);
      }
    }
  }

  for (const [key, actor] of Object.entries(state.actors)) {
    if (actor.id !== key) errors.push(`Actor key "${key}" does not match id "${actor.id}"`);
    if (!state.locations[actor.locationId]) {
      errors.push(`Actor "${actor.id}" is in non-existent location "${actor.locationId}"`);
    }
    for (const [statName, statVal] of Object.entries(actor.stats)) {
      if (!isFiniteNumber(statVal)) {
        errors.push(`Actor "${actor.id}" stat "${statName}" is not a finite number`);
      }
    }
    for (const [targetId, dims] of Object.entries(actor.relationships)) {
      if (!state.actors[targetId]) {
        errors.push(`Actor "${actor.id}" has relationship to non-existent actor "${targetId}"`);
      }
      for (const [dim, val] of Object.entries(dims)) {
        if (!Number.isInteger(val) || val < limits.minRel || val > limits.maxRel) {
          errors.push(`Actor "${actor.id}" relationship "${targetId}.${dim}" out of bounds: ${String(val)}`);
        }
      }
    }
  }

  for (const [key, item] of Object.entries(state.items)) {
    if (item.id !== key) errors.push(`Item key "${key}" does not match id "${item.id}"`);
    if (item.holderType === 'none') {
      if (item.holderId !== null) {
        errors.push(`Item "${item.id}" has holderType="none" but non-null holderId`);
      }
    } else if (item.holderType === 'actor') {
      if (!item.holderId || !state.actors[item.holderId]) {
        errors.push(`Item "${item.id}" held by non-existent actor "${String(item.holderId)}"`);
      }
    } else if (item.holderType === 'location') {
      if (!item.holderId || !state.locations[item.holderId]) {
        errors.push(`Item "${item.id}" placed in non-existent location "${String(item.holderId)}"`);
      }
    } else {
      errors.push(`Item "${item.id}" has invalid holderType "${String(item.holderType)}"`);
    }
  }

  for (const [key, quest] of Object.entries(state.quests)) {
    if (quest.id !== key) errors.push(`Quest key "${key}" does not match id "${quest.id}"`);
    if (!quest.allowedStatuses.includes(quest.status)) {
      errors.push(`Quest "${quest.id}" status "${quest.status}" not in allowedStatuses`);
    }
  }

  for (const [flagKey, flagVal] of Object.entries(state.flags)) {
    if (!VALID_ID_RE.test(flagKey)) {
      errors.push(`Invalid flag key "${flagKey}"`);
    }
    const t = typeof flagVal;
    if (t !== 'string' && t !== 'boolean' && !(t === 'number' && Number.isFinite(flagVal))) {
      errors.push(`Invalid flag value for "${flagKey}"`);
    }
  }

  return errors;
}

export function isNoopEvent(state: WorldState, evt: WorldDeltaEvent): boolean {
  switch (evt.kind) {
    case 'move_actor':
      return state.actors[evt.actorId]?.locationId === evt.locationId;
    case 'transfer_item': {
      const item = state.items[evt.itemId];
      return item?.holderType === evt.holderType && item?.holderId === evt.holderId;
    }
    case 'set_flag':
      return state.flags[evt.key] === evt.value;
    case 'set_quest_status':
      return state.quests[evt.questId]?.status === evt.status;
    case 'adjust_stat':
    case 'adjust_relationship':
      return evt.delta === 0;
    case 'advance_time':
    case 'add_actor':
    case 'add_location':
    case 'update_location':
    case 'add_item':
    case 'add_quest':
      return false;
    case 'set_opening': {
      const current = state.opening;
      if (!current) return false;
      return (
        current.locationId === evt.locationId &&
        current.firstLine === evt.firstLine &&
        canonicalJson(current.clock) === canonicalJson(evt.clock) &&
        canonicalJson(current.presentActorIds) === canonicalJson(evt.presentActorIds) &&
        canonicalJson(current.hooks) === canonicalJson(evt.hooks)
      );
    }
    case 'connect_locations': {
      const from = state.locations[evt.fromId];
      const to = state.locations[evt.toId];
      return Boolean(from && to && from.connections.includes(evt.toId) && to.connections.includes(evt.fromId));
    }
  }
}

export interface ValidateEventResult {
  readonly ok: boolean;
  readonly normalizedEvent?: WorldDeltaEvent;
  readonly error?: string;
}

/**
 * Validates a single proposed event against `state` and applies it to `state` in place
 * if valid (caller passes a working clone). Enforces LAE rules: extra=forbid, reason required,
 * allowUnconnected blocked for LLM, clamp + appliedDelta.
 */
export function validateAndApplyEvent(
  state: WorldState,
  raw: unknown,
  source: ProposalSource,
  limits: ValidatorLimits = DEFAULT_VALIDATOR_LIMITS,
): ValidateEventResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Event must be a plain object' };
  }

  const obj = raw as Record<string, unknown>;
  const kind = obj.kind;
  if (typeof kind !== 'string' || !(kind in ALLOWED_KEYS)) {
    return { ok: false, error: `Unknown event kind "${String(kind)}"` };
  }

  // extra="forbid": reject any unknown fields
  const allowed = ALLOWED_KEYS[kind as WorldDeltaEvent['kind']];
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) {
      return { ok: false, error: `Forbidden extra field "${key}" on ${kind}` };
    }
  }

  // Required non-empty reason (1..2000 chars)
  if (typeof obj.reason !== 'string' || obj.reason.trim().length === 0 || obj.reason.length > 2000) {
    return { ok: false, error: `${kind}: reason must be a non-empty string (<= 2000 chars)` };
  }
  const reason = obj.reason.trim();

  // Два флага (09-PLAN 2.1): механизм вкл/выкл и разрешение для LLM.
  if (STRUCTURAL_KINDS.has(kind)) {
    if (limits.structuralEvents === false) {
      return { ok: false, error: `${kind}: structural events are disabled` };
    }
    if (source === 'llm' && limits.structuralFromLlm !== true) {
      return { ok: false, error: `${kind}: LLM proposals cannot reshape the world` };
    }
  }

  switch (kind as WorldDeltaEvent['kind']) {
    case 'move_actor': {
      const actorId = obj.actorId;
      const locationId = obj.locationId;
      const allowUnconnected = obj.allowUnconnected === true;

      if (obj.allowUnconnected !== undefined && typeof obj.allowUnconnected !== 'boolean') {
        return { ok: false, error: 'move_actor: allowUnconnected must be boolean' };
      }
      if (allowUnconnected && source === 'llm') {
        return { ok: false, error: 'move_actor: allowUnconnected is forbidden for LLM proposals' };
      }
      if (typeof actorId !== 'string' || !state.actors[actorId]) {
        return { ok: false, error: `move_actor: actor "${String(actorId)}" does not exist` };
      }
      if (typeof locationId !== 'string' || !state.locations[locationId]) {
        return { ok: false, error: `move_actor: location "${String(locationId)}" does not exist` };
      }

      const actor = state.actors[actorId]!;
      const currentLoc = state.locations[actor.locationId]!;
      if (actor.locationId !== locationId && !allowUnconnected && !currentLoc.connections.includes(locationId)) {
        return {
          ok: false,
          error: `move_actor: "${locationId}" is not connected to "${currentLoc.id}"`,
        };
      }

      actor.locationId = locationId;
      const evt: MoveActorEvent = {
        kind: 'move_actor',
        actorId,
        locationId,
        ...(allowUnconnected ? { allowUnconnected: true } : {}),
        reason,
      };
      return { ok: true, normalizedEvent: evt };
    }

    case 'transfer_item': {
      const itemId = obj.itemId;
      const holderType = obj.holderType as ItemHolderType;
      const holderId = obj.holderId === undefined ? null : obj.holderId;

      if (typeof itemId !== 'string' || !state.items[itemId]) {
        return { ok: false, error: `transfer_item: item "${String(itemId)}" does not exist` };
      }
      if (holderType !== 'actor' && holderType !== 'location' && holderType !== 'none') {
        return { ok: false, error: `transfer_item: invalid holderType "${String(holderType)}"` };
      }
      if (holderType === 'none') {
        if (holderId !== null) {
          return { ok: false, error: 'transfer_item: holderId must be null when holderType="none"' };
        }
      } else if (holderType === 'actor') {
        if (typeof holderId !== 'string' || !state.actors[holderId]) {
          return { ok: false, error: `transfer_item: actor "${String(holderId)}" does not exist` };
        }
      } else {
        if (typeof holderId !== 'string' || !state.locations[holderId]) {
          return { ok: false, error: `transfer_item: location "${String(holderId)}" does not exist` };
        }
      }

      const item = state.items[itemId]!;
      item.holderType = holderType;
      item.holderId = holderType === 'none' ? null : (holderId as string);
      const evt: TransferItemEvent = {
        kind: 'transfer_item',
        itemId,
        holderType,
        holderId: item.holderId,
        reason,
      };
      return { ok: true, normalizedEvent: evt };
    }

    case 'set_flag': {
      const key = obj.key;
      const value = obj.value;
      if (typeof key !== 'string' || !VALID_ID_RE.test(key)) {
        return { ok: false, error: `set_flag: invalid flag key "${String(key)}"` };
      }
      const t = typeof value;
      if (t !== 'string' && t !== 'boolean' && !(t === 'number' && Number.isFinite(value))) {
        return { ok: false, error: `set_flag: value must be string, boolean, or finite number` };
      }
      state.flags[key] = value as FlagScalar;
      const evt: SetFlagEvent = { kind: 'set_flag', key, value: value as FlagScalar, reason };
      return { ok: true, normalizedEvent: evt };
    }

    case 'adjust_stat': {
      const actorId = obj.actorId;
      const stat = obj.stat;
      const delta = obj.delta;

      if (typeof actorId !== 'string' || !state.actors[actorId]) {
        return { ok: false, error: `adjust_stat: actor "${String(actorId)}" does not exist` };
      }
      const actor = state.actors[actorId]!;
      if (typeof stat !== 'string' || !(stat in actor.stats)) {
        return { ok: false, error: `adjust_stat: stat "${String(stat)}" does not exist on "${actorId}"` };
      }
      if (!isFiniteNumber(delta)) {
        return { ok: false, error: 'adjust_stat: delta must be a finite number (not bool/NaN/Inf)' };
      }
      if (source === 'llm' && Math.abs(delta) > limits.statDeltaLimit) {
        return { ok: false, error: `adjust_stat: |delta| exceeds limit (${limits.statDeltaLimit})` };
      }

      const current = actor.stats[stat]!;
      const next = clamp(current + delta, limits.minStat, limits.maxStat);
      const appliedDelta = next - current;
      actor.stats[stat] = next;

      const evt: AdjustStatEvent = {
        kind: 'adjust_stat',
        actorId,
        stat,
        delta,
        appliedDelta,
        reason,
      };
      return { ok: true, normalizedEvent: evt };
    }

    case 'adjust_relationship': {
      const sourceActorId = obj.sourceActorId;
      const targetActorId = obj.targetActorId;
      const dimension = obj.dimension;
      const delta = obj.delta;

      if (typeof sourceActorId !== 'string' || !state.actors[sourceActorId]) {
        return { ok: false, error: `adjust_relationship: source "${String(sourceActorId)}" does not exist` };
      }
      if (typeof targetActorId !== 'string' || !state.actors[targetActorId]) {
        return { ok: false, error: `adjust_relationship: target "${String(targetActorId)}" does not exist` };
      }
      if (sourceActorId === targetActorId) {
        return { ok: false, error: 'adjust_relationship: source and target cannot be the same actor' };
      }
      if (typeof dimension !== 'string' || !VALID_ID_RE.test(dimension)) {
        return { ok: false, error: `adjust_relationship: invalid dimension "${String(dimension)}"` };
      }
      if (!isFiniteNumber(delta) || !Number.isInteger(delta)) {
        return { ok: false, error: 'adjust_relationship: delta must be a finite integer' };
      }
      if (source === 'llm' && Math.abs(delta) > limits.relDeltaLimit) {
        return { ok: false, error: `adjust_relationship: |delta| exceeds limit (${limits.relDeltaLimit})` };
      }

      const actor = state.actors[sourceActorId]!;
      const relMap = (actor.relationships[targetActorId] ??= {});
      const current = relMap[dimension] ?? 0;
      const next = clamp(current + delta, limits.minRel, limits.maxRel);
      const appliedDelta = next - current;
      relMap[dimension] = next;

      const evt: AdjustRelationshipEvent = {
        kind: 'adjust_relationship',
        sourceActorId,
        targetActorId,
        dimension,
        delta,
        appliedDelta,
        reason,
      };
      return { ok: true, normalizedEvent: evt };
    }

    case 'set_quest_status': {
      const questId = obj.questId;
      const status = obj.status;
      if (typeof questId !== 'string' || !state.quests[questId]) {
        return { ok: false, error: `set_quest_status: quest "${String(questId)}" does not exist` };
      }
      const quest = state.quests[questId]!;
      if (typeof status !== 'string' || !quest.allowedStatuses.includes(status)) {
        return {
          ok: false,
          error: `set_quest_status: "${String(status)}" not in allowedStatuses for "${questId}"`,
        };
      }
      quest.status = status;
      const evt: SetQuestStatusEvent = { kind: 'set_quest_status', questId, status, reason };
      return { ok: true, normalizedEvent: evt };
    }

    case 'advance_time': {
      const minutes = obj.minutes;
      if (!isFiniteNumber(minutes) || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
        return { ok: false, error: 'advance_time: minutes must be an integer between 1 and 1440' };
      }
      state.clock = advanceClock(state.clock, minutes);
      const evt: AdvanceTimeEvent = { kind: 'advance_time', minutes, reason };
      return { ok: true, normalizedEvent: evt };
    }

    case 'add_actor': {
      if (source === 'llm') {
        return { ok: false, error: 'add_actor: LLM proposals cannot spawn new actors directly' };
      }
      const actorId = obj.actorId;
      const name = obj.name;
      const locationId = obj.locationId;
      const description = typeof obj.description === 'string' ? obj.description.trim() : '';
      if (typeof actorId !== 'string' || !VALID_ID_RE.test(actorId)) {
        return { ok: false, error: `add_actor: invalid actorId "${String(actorId)}"` };
      }
      if (state.actors[actorId]) {
        return { ok: false, error: `add_actor: actor "${actorId}" already exists` };
      }
      if (typeof name !== 'string' || name.trim().length === 0) {
        return { ok: false, error: 'add_actor: name must be a non-empty string' };
      }
      if (typeof locationId !== 'string' || !state.locations[locationId]) {
        return { ok: false, error: `add_actor: location "${String(locationId)}" does not exist` };
      }
      const rawStats = obj.stats;
      const stats: Record<string, number> = {};
      if (rawStats && typeof rawStats === 'object' && !Array.isArray(rawStats)) {
        for (const [k, v] of Object.entries(rawStats as Record<string, unknown>)) {
          if (isFiniteNumber(v)) {
            stats[k] = clamp(v, limits.minStat, limits.maxStat);
          }
        }
      }
      state.actors[actorId] = {
        id: actorId,
        name: name.trim(),
        locationId,
        isPlayer: false,
        description: description || 'Новый житель мира.',
        stats: Object.keys(stats).length > 0 ? stats : { hp: 20 },
        relationships: {},
      };
      const evt: AddActorEvent = {
        kind: 'add_actor',
        actorId,
        name: name.trim(),
        locationId,
        description: description || 'Новый житель мира.',
        ...(Object.keys(stats).length > 0 ? { stats } : {}),
        reason,
      };
      return { ok: true, normalizedEvent: evt };
    }

    case 'add_location': {
      const locationId = obj.locationId;
      if (typeof locationId !== 'string' || !VALID_ID_RE.test(locationId)) {
        return { ok: false, error: `add_location: invalid locationId "${String(locationId)}"` };
      }
      if (state.locations[locationId]) {
        return { ok: false, error: `add_location: location "${locationId}" already exists` };
      }
      const name = typeof obj.name === 'string' ? obj.name.trim() : '';
      if (name.length === 0 || name.length > MAX_NAME_CHARS) {
        return { ok: false, error: `add_location: name must be 1..${MAX_NAME_CHARS} chars` };
      }
      const description = typeof obj.description === 'string' ? obj.description.trim() : '';
      if (description.length > MAX_DESCRIPTION_CHARS) {
        return {
          ok: false,
          error: `add_location: description must be <= ${MAX_DESCRIPTION_CHARS} chars`,
        };
      }
      const rawConnections = obj.connections === undefined ? [] : obj.connections;
      if (!Array.isArray(rawConnections)) {
        return { ok: false, error: 'add_location: connections must be an array of ids' };
      }
      const connections: string[] = [];
      for (const conn of rawConnections) {
        if (typeof conn !== 'string' || !state.locations[conn]) {
          return { ok: false, error: `add_location: connection "${String(conn)}" does not exist` };
        }
        if (conn === locationId) {
          return { ok: false, error: 'add_location: location cannot connect to itself' };
        }
        if (!connections.includes(conn)) connections.push(conn);
      }

      state.locations[locationId] = {
        id: locationId,
        name,
        description: description || name,
        connections: [],
      };
      for (const conn of connections) {
        state.locations[locationId]!.connections.push(conn);
        const other = state.locations[conn]!;
        if (!other.connections.includes(locationId)) other.connections.push(locationId);
      }

      const evt: AddLocationEvent = {
        kind: 'add_location',
        locationId,
        name,
        description: description || name,
        ...(connections.length > 0 ? { connections } : {}),
        reason,
      };
      return { ok: true, normalizedEvent: evt };
    }

    case 'update_location': {
      const locationId = obj.locationId;
      if (typeof locationId !== 'string' || !state.locations[locationId]) {
        return {
          ok: false,
          error: `update_location: location "${String(locationId)}" does not exist`,
        };
      }
      if (obj.name === undefined && obj.description === undefined) {
        return { ok: false, error: 'update_location: nothing to update (name/description)' };
      }
      const location = state.locations[locationId]!;
      let name: string | undefined;
      let description: string | undefined;

      if (obj.name !== undefined) {
        if (typeof obj.name !== 'string') {
          return { ok: false, error: 'update_location: name must be a string' };
        }
        name = obj.name.trim();
        if (name.length === 0 || name.length > MAX_NAME_CHARS) {
          return {
            ok: false,
            error: `update_location: name must be 1..${MAX_NAME_CHARS} chars`,
          };
        }
      }
      if (obj.description !== undefined) {
        if (typeof obj.description !== 'string') {
          return { ok: false, error: 'update_location: description must be a string' };
        }
        description = obj.description.trim();
        if (description.length > MAX_DESCRIPTION_CHARS) {
          return {
            ok: false,
            error: `update_location: description must be <= ${MAX_DESCRIPTION_CHARS} chars`,
          };
        }
      }

      if (name !== undefined) location.name = name;
      if (description !== undefined) location.description = description;

      const evt: UpdateLocationEvent = {
        kind: 'update_location',
        locationId,
        ...(name !== undefined ? { name } : {}),
        ...(description !== undefined ? { description } : {}),
        reason,
      };
      return { ok: true, normalizedEvent: evt };
    }

    case 'connect_locations': {
      const fromId = obj.fromId;
      const toId = obj.toId;
      if (typeof fromId !== 'string' || !state.locations[fromId]) {
        return {
          ok: false,
          error: `connect_locations: location "${String(fromId)}" does not exist`,
        };
      }
      if (typeof toId !== 'string' || !state.locations[toId]) {
        return { ok: false, error: `connect_locations: location "${String(toId)}" does not exist` };
      }
      if (fromId === toId) {
        return { ok: false, error: 'connect_locations: location cannot connect to itself' };
      }

      const from = state.locations[fromId]!;
      const to = state.locations[toId]!;
      if (!from.connections.includes(toId)) from.connections.push(toId);
      if (!to.connections.includes(fromId)) to.connections.push(fromId);

      const evt: ConnectLocationsEvent = {
        kind: 'connect_locations',
        fromId,
        toId,
        reason,
      };
      return { ok: true, normalizedEvent: evt };
    }

    case 'add_item': {
      const itemId = obj.itemId;
      if (typeof itemId !== 'string' || !VALID_ID_RE.test(itemId)) {
        return { ok: false, error: `add_item: invalid itemId "${String(itemId)}"` };
      }
      if (state.items[itemId]) {
        return { ok: false, error: `add_item: item "${itemId}" already exists` };
      }
      const name = typeof obj.name === 'string' ? obj.name.trim() : '';
      if (name.length === 0 || name.length > MAX_NAME_CHARS) {
        return { ok: false, error: `add_item: name must be 1..${MAX_NAME_CHARS} chars` };
      }
      const description = typeof obj.description === 'string' ? obj.description.trim() : '';
      if (description.length > MAX_DESCRIPTION_CHARS) {
        return {
          ok: false,
          error: `add_item: description must be <= ${MAX_DESCRIPTION_CHARS} chars`,
        };
      }
      const holderType = obj.holderType;
      if (holderType !== 'actor' && holderType !== 'location' && holderType !== 'none') {
        return { ok: false, error: `add_item: invalid holderType "${String(holderType)}"` };
      }
      const rawHolderId = obj.holderId === undefined ? null : obj.holderId;
      let holderId: string | null = null;
      if (holderType === 'none') {
        if (rawHolderId !== null) {
          return { ok: false, error: 'add_item: holderId must be null when holderType="none"' };
        }
      } else if (holderType === 'actor') {
        if (typeof rawHolderId !== 'string' || !state.actors[rawHolderId]) {
          return { ok: false, error: `add_item: actor "${String(rawHolderId)}" does not exist` };
        }
        holderId = rawHolderId;
      } else {
        if (typeof rawHolderId !== 'string' || !state.locations[rawHolderId]) {
          return { ok: false, error: `add_item: location "${String(rawHolderId)}" does not exist` };
        }
        holderId = rawHolderId;
      }

      state.items[itemId] = {
        id: itemId,
        name,
        description: description || name,
        holderType,
        holderId,
      };

      const evt: AddItemEvent = {
        kind: 'add_item',
        itemId,
        name,
        description: description || name,
        holderType,
        holderId,
        reason,
      };
      return { ok: true, normalizedEvent: evt };
    }

    case 'add_quest': {
      const questId = obj.questId;
      if (typeof questId !== 'string' || !VALID_ID_RE.test(questId)) {
        return { ok: false, error: `add_quest: invalid questId "${String(questId)}"` };
      }
      if (state.quests[questId]) {
        return { ok: false, error: `add_quest: quest "${questId}" already exists` };
      }
      const name = typeof obj.name === 'string' ? obj.name.trim() : '';
      if (name.length === 0 || name.length > MAX_NAME_CHARS) {
        return { ok: false, error: `add_quest: name must be 1..${MAX_NAME_CHARS} chars` };
      }
      const description = typeof obj.description === 'string' ? obj.description.trim() : '';
      if (description.length > MAX_DESCRIPTION_CHARS) {
        return {
          ok: false,
          error: `add_quest: description must be <= ${MAX_DESCRIPTION_CHARS} chars`,
        };
      }

      let allowedStatuses: string[] = [...DEFAULT_QUEST_STATUSES];
      if (obj.allowedStatuses !== undefined) {
        if (!Array.isArray(obj.allowedStatuses) || obj.allowedStatuses.length === 0) {
          return { ok: false, error: 'add_quest: allowedStatuses must be a non-empty array' };
        }
        allowedStatuses = [];
        for (const st of obj.allowedStatuses) {
          if (typeof st !== 'string' || !VALID_ID_RE.test(st)) {
            return { ok: false, error: `add_quest: invalid status "${String(st)}"` };
          }
          if (!allowedStatuses.includes(st)) allowedStatuses.push(st);
        }
      }
      const status = obj.status === undefined ? allowedStatuses[0]! : obj.status;
      if (typeof status !== 'string' || !allowedStatuses.includes(status)) {
        return { ok: false, error: `add_quest: status "${String(status)}" not in allowedStatuses` };
      }

      state.quests[questId] = {
        id: questId,
        name,
        description: description || name,
        status,
        allowedStatuses,
      };

      const evt: AddQuestEvent = {
        kind: 'add_quest',
        questId,
        name,
        description: description || name,
        status,
        allowedStatuses,
        reason,
      };
      return { ok: true, normalizedEvent: evt };
    }

    case 'set_opening': {
      const opening = validateOpeningScene(state, obj);
      if (!opening.ok) return { ok: false, error: `set_opening: ${opening.error}` };
      state.opening = opening.value;
      const evt: SetOpeningEvent = {
        kind: 'set_opening',
        locationId: opening.value.locationId,
        clock: opening.value.clock,
        presentActorIds: opening.value.presentActorIds,
        hooks: opening.value.hooks,
        firstLine: opening.value.firstLine,
        reason,
      };
      return { ok: true, normalizedEvent: evt };
    }
  }
}
