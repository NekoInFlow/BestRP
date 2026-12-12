export interface WorldClock {
  day: number;
  hour: number;
  minute: number;
}

export interface Location {
  readonly id: string;
  name: string;
  description: string;
  connections: string[];
  attributes?: Record<string, unknown>;
}

export interface Actor {
  readonly id: string;
  name: string;
  locationId: string;
  readonly isPlayer: boolean;
  description: string;
  stats: Record<string, number>;
  relationships: Record<string, Record<string, number>>;
}

export type ItemHolderType = 'actor' | 'location' | 'none';

export interface Item {
  readonly id: string;
  name: string;
  description: string;
  holderType: ItemHolderType;
  holderId: string | null;
  attributes?: Record<string, unknown>;
}

export interface Quest {
  readonly id: string;
  name: string;
  description: string;
  status: string;
  allowedStatuses: string[];
}

export type FlagScalar = string | number | boolean;

/**
 * Стартовая сцена (09-PLAN 2.2). Аналог «scenario» + «first_mes» из карточек персонажей,
 * поднятый до уровня мира: место, время, кто на сцене, 2–3 крючка и первая строка.
 */
export interface OpeningScene {
  readonly locationId: string;
  readonly clock: WorldClock;
  readonly presentActorIds: string[];
  readonly hooks: string[];
  readonly firstLine: string;
}

export interface WorldState {
  readonly schemaVersion: 1;
  readonly worldId: string;
  readonly playerActorId: string;
  clock: WorldClock;
  locations: Record<string, Location>;
  actors: Record<string, Actor>;
  items: Record<string, Item>;
  quests: Record<string, Quest>;
  flags: Record<string, FlagScalar>;
  /** Необязательна: мир без прописанного старта тоже допустим. */
  opening?: OpeningScene;
}

export interface MoveActorEvent {
  readonly kind: 'move_actor';
  readonly actorId: string;
  readonly locationId: string;
  readonly allowUnconnected?: boolean;
  readonly reason: string;
}

export interface TransferItemEvent {
  readonly kind: 'transfer_item';
  readonly itemId: string;
  readonly holderType: ItemHolderType;
  readonly holderId: string | null;
  readonly reason: string;
}

export interface SetFlagEvent {
  readonly kind: 'set_flag';
  readonly key: string;
  readonly value: FlagScalar;
  readonly reason: string;
}

export interface AdjustStatEvent {
  readonly kind: 'adjust_stat';
  readonly actorId: string;
  readonly stat: string;
  readonly delta: number;
  readonly appliedDelta?: number;
  readonly reason: string;
}

export interface AdjustRelationshipEvent {
  readonly kind: 'adjust_relationship';
  readonly sourceActorId: string;
  readonly targetActorId: string;
  readonly dimension: string;
  readonly delta: number;
  readonly appliedDelta?: number;
  readonly reason: string;
}

export interface SetQuestStatusEvent {
  readonly kind: 'set_quest_status';
  readonly questId: string;
  readonly status: string;
  readonly reason: string;
}

export interface AdvanceTimeEvent {
  readonly kind: 'advance_time';
  readonly minutes: number;
  readonly reason: string;
}

export interface AddActorEvent {
  readonly kind: 'add_actor';
  readonly actorId: string;
  readonly name: string;
  readonly locationId: string;
  readonly description: string;
  readonly stats?: Record<string, number>;
  readonly reason: string;
}

/** Структурные события (09-PLAN 2.1): мир можно достраивать после старта. */
export interface AddLocationEvent {
  readonly kind: 'add_location';
  readonly locationId: string;
  readonly name: string;
  readonly description: string;
  /** Существующие места, с которыми сразу связываем новое (связь в обе стороны). */
  readonly connections?: string[];
  readonly reason: string;
}

export interface UpdateLocationEvent {
  readonly kind: 'update_location';
  readonly locationId: string;
  readonly name?: string;
  readonly description?: string;
  readonly reason: string;
}

export interface ConnectLocationsEvent {
  readonly kind: 'connect_locations';
  readonly fromId: string;
  readonly toId: string;
  readonly reason: string;
}

export interface AddItemEvent {
  readonly kind: 'add_item';
  readonly itemId: string;
  readonly name: string;
  readonly description: string;
  readonly holderType: ItemHolderType;
  readonly holderId: string | null;
  readonly reason: string;
}

export interface AddQuestEvent {
  readonly kind: 'add_quest';
  readonly questId: string;
  readonly name: string;
  readonly description: string;
  readonly status?: string;
  readonly allowedStatuses?: string[];
  readonly reason: string;
}

export interface SetOpeningEvent {
  readonly kind: 'set_opening';
  readonly locationId: string;
  readonly clock: WorldClock;
  readonly presentActorIds: string[];
  readonly hooks: string[];
  readonly firstLine: string;
  readonly reason: string;
}

export type WorldDeltaEvent =
  | SetOpeningEvent
  | MoveActorEvent
  | TransferItemEvent
  | SetFlagEvent
  | AdjustStatEvent
  | AdjustRelationshipEvent
  | SetQuestStatusEvent
  | AdvanceTimeEvent
  | AddActorEvent
  | AddLocationEvent
  | UpdateLocationEvent
  | ConnectLocationsEvent
  | AddItemEvent
  | AddQuestEvent;

export type ProposalSource = 'llm' | 'director';
export type ValidationMode = 'strict' | 'soft';

export interface ValidatorLimits {
  readonly statDeltaLimit: number;
  readonly minStat: number;
  readonly maxStat: number;
  readonly relDeltaLimit: number;
  readonly minRel: number;
  readonly maxRel: number;
  readonly maxEventsPerTurn: number;
  /** Флаг 1: структурные события включены (по умолчанию да). */
  readonly structuralEvents?: boolean;
  /** Флаг 2: структурные события может предлагать LLM (по умолчанию нет). */
  readonly structuralFromLlm?: boolean;
}

export interface ProposeAndApplyInput {
  readonly storyId: string;
  readonly branchId: string;
  readonly source: ProposalSource;
  readonly events: readonly unknown[];
  readonly mode?: ValidationMode;
  readonly signal?: AbortSignal;
}

export interface ApplyProposalResult {
  readonly ok: boolean;
  readonly appliedEvents: WorldDeltaEvent[];
  readonly errors: string[];
  readonly warnings: string[];
}

export interface StateProjection {
  readonly clock: WorldClock;
  readonly viewer: Actor;
  readonly location: Location;
  readonly connectedLocations: Array<{ id: string; name: string }>;
  readonly actorsHere: Actor[];
  readonly visibleItems: Item[];
  readonly activeQuests: Quest[];
  readonly opening?: OpeningScene;
  readonly validIds: {
    readonly locations: string[];
    readonly actors: string[];
    readonly items: string[];
    readonly quests: string[];
  };
}

export interface WorldService {
  initWorld(storyId: string, branchId: string, initialState: WorldState): void;
  getWorldState(storyId: string, branchId: string): WorldState;
  proposeAndApply(input: ProposeAndApplyInput): Promise<ApplyProposalResult>;
}
