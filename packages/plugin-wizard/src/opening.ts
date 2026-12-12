import type { OpeningScene, WorldState } from '@bestrp/plugin-world';
import type { WorldBlueprint } from './types';

/**
 * Стартовая сцена из готового мира (09-PLAN 2.2).
 *
 * Ничего не выдумываем: место и время берём из мира, «кто на сцене» — из расположения жителей,
 * крючки — из активных дел и открытых фактов, первую строку — из `intro` мира.
 * Если крючков нет совсем, стартовую сцену не сочиняем: мир просто начнётся без неё.
 */
export function buildOpeningScene(
  state: WorldState,
  intro: string,
  publicFacts: readonly string[] = [],
): OpeningScene | undefined {
  const hero = state.actors[state.playerActorId];
  if (!hero) return undefined;

  const firstLine = intro.trim();
  if (firstLine.length === 0) return undefined;

  const presentActorIds = Object.values(state.actors)
    .filter((a) => a.locationId === hero.locationId && a.id !== hero.id)
    .map((a) => a.id);

  const hooks: string[] = [];
  for (const quest of Object.values(state.quests)) {
    if (quest.status === 'active' && hooks.length < 2) hooks.push(quest.name);
  }
  for (const fact of publicFacts) {
    const text = fact.trim();
    if (text.length > 0 && hooks.length < 3) hooks.push(text);
  }
  if (hooks.length === 0) return undefined;

  return {
    locationId: hero.locationId,
    clock: { ...state.clock },
    presentActorIds,
    hooks: hooks.slice(0, 3),
    firstLine,
  };
}

/** Удобная обёртка для мастера миров: собирает стартовую сцену из чертежа мира. */
export function buildOpeningFromBlueprint(blueprint: WorldBlueprint): OpeningScene | undefined {
  const publicFacts = blueprint.facts.filter((f) => f.isPublic).map((f) => f.content);
  return buildOpeningScene(blueprint.worldState, blueprint.intro, publicFacts);
}
