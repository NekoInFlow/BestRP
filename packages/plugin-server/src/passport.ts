import type { DbService, EpistemicState } from '@bestrp/plugin-db';
import type { Actor, WorldService, WorldState } from '@bestrp/plugin-world';
import type { CardsService, CharacterSheet } from '@bestrp/plugin-cards';
import type { SimulationService } from '@bestrp/plugin-simulation';

/**
 * Паспорт персонажа (09-PLAN 3.5).
 *
 * Авторский взгляд: видно, кто что знает и как к кому относится.
 * Тайна возвращается отдельным полем `secret` — интерфейс держит её под конвертом,
 * а «что знает» собирается только из тех фактов, которые персонаж реально знает,
 * поэтому чужие тайны в список не попадают.
 */
export interface PassportKnownFact {
  readonly content: string;
  readonly state: EpistemicState;
  /** От кого узнал: `public` — общий факт, иначе id жителя. */
  readonly source: string | null;
}

export interface PersonPassport {
  readonly actorId: string;
  readonly name: string;
  readonly description: string;
  readonly isPlayer: boolean;
  readonly locationId: string;
  readonly locationName: string;
  /** Как герой относится к жителю. */
  readonly playerToActor: Record<string, number>;
  /** Как житель относится к герою. */
  readonly actorToPlayer: Record<string, number>;
  readonly goal: string;
  readonly fear: string;
  /** Пусто, если тайны нет. Интерфейс показывает это под конвертом. */
  readonly secret: string;
  readonly hasSheet: boolean;
  readonly speechTags: string[];
  readonly speechExamples: string[];
  readonly knows: PassportKnownFact[];
  /** Сколько фактов персонаж знает всего (включая непоказанные по лимиту). */
  readonly knowsCount: number;
  readonly voiceCues: string[];
  readonly tier: string | null;
  /** 0..100 — насколько житель занят собой; «активность» из симуляции. */
  readonly activity: number | null;
}

const KNOWS_LIMIT = 12;

export interface PassportDeps {
  readonly db: DbService;
  readonly world: WorldService;
  readonly cards?: CardsService;
  readonly simulation?: SimulationService;
}

function relationshipOf(actor: Actor | undefined, otherId: string): Record<string, number> {
  const raw = actor?.relationships?.[otherId];
  return raw ? { ...raw } : {};
}

export function buildPersonPassport(
  deps: PassportDeps,
  input: { storyId: string; branchId: string; actorId: string; knowsLimit?: number },
): PersonPassport | null {
  const state: WorldState = deps.world.getWorldState(input.storyId, input.branchId);
  const actor = state.actors[input.actorId];
  if (!actor) return null;

  const player = state.actors[state.playerActorId];
  const location = state.locations[actor.locationId];
  const sheet: CharacterSheet | undefined = deps.cards
    ?.listSheets(input.storyId, input.branchId)
    .find((s) => s.actorId === input.actorId);

  const limit = input.knowsLimit ?? KNOWS_LIMIT;
  const knowledge = deps.db.listKnowledgeForViewer(input.storyId, input.branchId, input.actorId);
  const seen = new Set<string>();
  const knows: PassportKnownFact[] = [];

  // Сначала то, что персонаж узнал сам (не общие факты), потом общий канон.
  const ordered = [...knowledge].sort((a, b) => {
    const aPublic = a.sourceHolder === null ? 1 : 0;
    const bPublic = b.sourceHolder === null ? 1 : 0;
    return aPublic - bPublic;
  });

  let knowsCount = 0;
  const pushFact = (factId: string, state: EpistemicState, source: string | null) => {
    if (seen.has(factId)) return;
    seen.add(factId);
    const fact = deps.db.getFactById(factId, input.branchId);
    if (!fact || fact.invalidatedAtSeq !== null) return;
    knowsCount += 1;
    if (knows.length >= limit) return;
    knows.push({ content: fact.content, state, source });
  };

  for (const record of ordered) {
    pushFact(record.factId, record.epistemicState, record.sourceHolder);
  }

  // Общий канон знают все — но он идёт после личного и не вытесняет его.
  for (const fact of deps.db.listActiveFacts(input.storyId, input.branchId)) {
    if (!fact.isPublic) continue;
    pushFact(fact.id, 'knows', 'public');
  }

  const profile = deps.simulation?.getSnapshot(input.storyId, input.branchId)?.profiles.find(
    (p) => p.actorId === input.actorId,
  );

  return {
    actorId: actor.id,
    name: actor.name,
    description: actor.description,
    isPlayer: actor.isPlayer,
    locationId: actor.locationId,
    locationName: location?.name ?? actor.locationId,
    playerToActor: relationshipOf(player, actor.id),
    actorToPlayer: relationshipOf(actor, state.playerActorId),
    goal: sheet?.goal ?? '',
    fear: sheet?.fear ?? '',
    secret: sheet?.secret ?? '',
    hasSheet: Boolean(sheet),
    speechTags: sheet?.speechTags ?? [],
    speechExamples: sheet?.speechExamples ?? [],
    knows,
    knowsCount,
    voiceCues: profile?.voiceCues ?? [],
    tier: profile?.tier ?? null,
    activity: profile?.activity ?? null,
  };
}

/** Человеческая подпись отношения — одна строка, без таблиц. */
export function describeAttitude(value: number): string {
  if (value >= 15) return 'тёплое';
  if (value >= 6) return 'дружеское';
  if (value >= -5) return 'ровное';
  if (value >= -14) return 'настороженное';
  return 'враждебное';
}
