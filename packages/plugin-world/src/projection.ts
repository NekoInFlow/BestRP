import type { StateProjection, WorldState } from './types';

/**
 * Builds the perspective-restricted projection shown to the LLM (LAE §2.3 [Р]).
 * Structurally excludes items held by NPCs in other locations so hidden items cannot leak.
 */
export function buildStateProjection(state: WorldState, viewerActorId: string): StateProjection {
  const viewer = state.actors[viewerActorId];
  if (!viewer) {
    throw new Error(`Viewer actor "${viewerActorId}" not found in world state`);
  }
  const location = state.locations[viewer.locationId];
  if (!location) {
    throw new Error(`Location "${viewer.locationId}" not found in world state`);
  }

  const actorsHere = Object.values(state.actors).filter((a) => a.locationId === location.id);
  const visibleItems = Object.values(state.items).filter(
    (item) =>
      (item.holderType === 'actor' && item.holderId === viewer.id) ||
      (item.holderType === 'location' && item.holderId === location.id),
  );
  const connectedLocations = location.connections
    .map((id) => state.locations[id])
    .filter((l): l is NonNullable<typeof l> => Boolean(l))
    .map((l) => ({ id: l.id, name: l.name }));

  const activeQuests = Object.values(state.quests).filter((q) => q.status === 'active');

  return {
    clock: { ...state.clock },
    viewer: structuredClone(viewer),
    location: structuredClone(location),
    connectedLocations,
    actorsHere: actorsHere.map((a) => structuredClone(a)),
    visibleItems: visibleItems.map((i) => structuredClone(i)),
    activeQuests: activeQuests.map((q) => structuredClone(q)),
    ...(state.opening ? { opening: structuredClone(state.opening) } : {}),
    validIds: {
      locations: Object.keys(state.locations),
      actors: Object.keys(state.actors),
      items: Object.keys(state.items),
      quests: Object.keys(state.quests),
    },
  };
}
