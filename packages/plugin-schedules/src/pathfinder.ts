import type { Location } from '@bestrp/plugin-world';

function norm(s: string): string {
  return s.trim().toLowerCase().replaceAll('ё', 'е');
}

/**
 * Resolves a location by ID, exact name, or Russian substring/stem match
 * (fixes Chasm's English-only location matching from corpus 19 §4.3 [О]).
 */
export function resolveLocationByNameOrId(
  locations: Readonly<Record<string, Location>>,
  query: string,
): Location | null {
  const q = norm(query);
  if (!q) return null;

  // 1. Exact ID match
  if (locations[query]) return locations[query]!;
  for (const loc of Object.values(locations)) {
    if (norm(loc.id) === q || norm(loc.name) === q) {
      return loc;
    }
  }

  // 2. Substring or 5-char Russian stem match
  const stem = q.length >= 5 ? q.slice(0, 5) : q;
  for (const loc of Object.values(locations)) {
    const nameNorm = norm(loc.name);
    if (nameNorm.includes(q) || (stem.length >= 4 && nameNorm.includes(stem))) {
      return loc;
    }
  }

  return null;
}

/**
 * Shortest path (BFS) over world location graph connections.
 * Returns array of hop locationIds excluding `fromId` (empty array if already there, null if unreachable).
 */
export function findLocationPath(
  locations: Readonly<Record<string, Location>>,
  fromId: string,
  toId: string,
): string[] | null {
  if (fromId === toId) return [];
  if (!locations[fromId] || !locations[toId]) return null;

  const visited = new Set<string>([fromId]);
  const queue: Array<{ id: string; path: string[] }> = [{ id: fromId, path: [] }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const loc = locations[current.id];
    if (!loc) continue;

    for (const nextId of loc.connections) {
      if (visited.has(nextId) || !locations[nextId]) continue;
      const nextPath = [...current.path, nextId];
      if (nextId === toId) return nextPath;
      visited.add(nextId);
      queue.push({ id: nextId, path: nextPath });
    }
  }

  return null;
}
