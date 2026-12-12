import { stemRuForFts, type DbService } from '@bestrp/plugin-db';
import type {
  EvaluateLorebookInput,
  EvaluateLorebookResult,
  LorebookService,
  LoreEntry,
} from './types';

const PLUGIN_ID = 'lorebook';
const DATA_KEY = 'entries';

function estimateRuTokens(text: string): number {
  if (!text) return 0;
  let cyr = 0;
  let other = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c >= 0x0400 && c <= 0x052f) cyr++;
    else other++;
  }
  return Math.max(1, Math.ceil(cyr / 2.2 + other / 4.0));
}

function tokenizeStemmed(text: string): Set<string> {
  return new Set(stemRuForFts(text).split(' ').filter(Boolean));
}

function keyMatchesTokens(key: string, stemmedTokens: Set<string>, rawLower: string): boolean {
  const trimmed = key.trim();
  if (!trimmed) return false;
  const keyStems = stemRuForFts(trimmed).split(' ').filter(Boolean);
  if (keyStems.length === 0) return false;
  if (keyStems.length === 1) {
    return stemmedTokens.has(keyStems[0]!);
  }
  // Multi-word key: every stemmed token must appear (or exact lowercase substring)
  return (
    rawLower.includes(trimmed.toLowerCase()) ||
    keyStems.every((s) => stemmedTokens.has(s))
  );
}

function entryMatchesText(entry: LoreEntry, scanText: string): boolean {
  if (entry.keys.length === 0) return false;
  const tokens = tokenizeStemmed(scanText);
  const rawLower = scanText.toLowerCase();

  const primaryHit = entry.keys.some((k) => keyMatchesTokens(k, tokens, rawLower));
  if (!primaryHit) return false;

  if (entry.secondaryKeys && entry.secondaryKeys.length > 0) {
    const hits = entry.secondaryKeys.map((k) => keyMatchesTokens(k, tokens, rawLower));
    const anyHit = hits.some(Boolean);
    const allHit = hits.every(Boolean);
    const logic = entry.secondaryLogic ?? 'and_any';
    if (logic === 'and_any' && !anyHit) return false;
    if (logic === 'not_any' && anyHit) return false;
    if (logic === 'and_all' && !allHit) return false;
    if (logic === 'not_all' && allHit) return false;
  }

  return true;
}

function isVisibleToViewer(entry: LoreEntry, viewerId: string): boolean {
  if (!entry.viewerFilter || entry.viewerFilter.length === 0) return true;
  if (viewerId === '*') return true;
  return entry.viewerFilter.includes(viewerId);
}

/**
 * Lorebook engine grounded in file 18 [О] (SillyTavern World Info) + file 16 [Р] (Russian stemming)
 * + AD-6 viewerFilter pre-filtering BEFORE key matching & recursion.
 */
export class LorebookServiceImpl implements LorebookService {
  constructor(private readonly db: DbService) {}

  listEntries(storyId: string, branchId: string): LoreEntry[] {
    return this.db.getPluginData<LoreEntry[]>(PLUGIN_ID, storyId, branchId, DATA_KEY) ?? [];
  }

  upsertEntry(storyId: string, branchId: string, entry: LoreEntry): void {
    const list = this.listEntries(storyId, branchId);
    const next = list.filter((e) => e.id !== entry.id);
    const normalized = { ...entry, enabled: entry.enabled !== false };
    next.push(normalized);
    // Append causal event first so branch headSeq advances and never leaks across sibling branches!
    const ev = this.db.appendEvent({
      storyId,
      branchId,
      kind: 'lorebook.entry_upserted',
      payload: { id: normalized.id, title: normalized.title },
    });
    this.db.setPluginData({
      pluginId: PLUGIN_ID,
      storyId,
      branchId,
      key: DATA_KEY,
      value: next,
      seq: ev.seq,
    });
  }

  deleteEntry(storyId: string, branchId: string, entryId: string): void {
    const next = this.listEntries(storyId, branchId).filter((e) => e.id !== entryId);
    const ev = this.db.appendEvent({
      storyId,
      branchId,
      kind: 'lorebook.entry_deleted',
      payload: { id: entryId },
    });
    this.db.setPluginData({
      pluginId: PLUGIN_ID,
      storyId,
      branchId,
      key: DATA_KEY,
      value: next,
      seq: ev.seq,
    });
  }

  evaluate(input: EvaluateLorebookInput): EvaluateLorebookResult {
    const maxDepth = input.maxRecursionDepth ?? 3;
    const budget = input.tokenBudget ?? 2000;

    // AD-6: pre-filter disabled & unauthorized viewer entries BEFORE scanning!
    const eligible = this.listEntries(input.storyId, input.branchId).filter(
      (e) => e.enabled !== false && isVisibleToViewer(e, input.viewerId),
    );

    const activated = new Map<string, LoreEntry>();
    let newlyActivated: LoreEntry[] = [];

    // Sticky / cooldown tracking (§131 SillyTavern) when turnNumber is supplied
    const turnNo = input.turnNumber;
    const timingKey = 'entry_timings';
    const timings =
      typeof turnNo === 'number'
        ? {
            ...(this.db.getPluginData<Record<string, { stickyUntil: number; cooldownUntil: number }>>(
              PLUGIN_ID,
              input.storyId,
              input.branchId,
              timingKey,
            ) ?? {}),
          }
        : null;
    let timingsDirty = false;

    // Pass 0: constant entries + currently sticky entries
    for (const entry of eligible) {
      if (entry.constant) {
        activated.set(entry.id, entry);
      } else if (timings && typeof turnNo === 'number') {
        const t = timings[entry.id];
        if (t && turnNo <= t.stickyUntil) {
          activated.set(entry.id, entry);
        }
      }
    }

    // Pass 1: direct match against scanText (respecting cooldown)
    for (const entry of eligible) {
      if (activated.has(entry.id)) continue;
      if (timings && typeof turnNo === 'number') {
        const t = timings[entry.id];
        if (t && turnNo > t.stickyUntil && turnNo <= t.cooldownUntil) {
          continue; // Cooling down
        }
      }
      if (entryMatchesText(entry, input.scanText)) {
        activated.set(entry.id, entry);
        newlyActivated.push(entry);
        if (timings && typeof turnNo === 'number' && ((entry.sticky ?? 0) > 0 || (entry.cooldown ?? 0) > 0)) {
          const stickyUntil = turnNo + Math.max(0, (entry.sticky ?? 1) - 1);
          const cooldownUntil = stickyUntil + Math.max(0, entry.cooldown ?? 0);
          timings[entry.id] = { stickyUntil, cooldownUntil };
          timingsDirty = true;
        }
      }
    }

    // Pass 2..maxDepth: bounded recursion over newly activated entries' contents
    for (let depth = 0; depth < maxDepth && newlyActivated.length > 0; depth++) {
      const recursionCorpus = newlyActivated
        .filter((e) => !e.preventRecursion)
        .map((e) => e.content)
        .join('\n');

      if (!recursionCorpus.trim()) break;

      const nextWave: LoreEntry[] = [];
      for (const entry of eligible) {
        if (activated.has(entry.id) || entry.excludeRecursion) continue;
        if (entryMatchesText(entry, recursionCorpus)) {
          activated.set(entry.id, entry);
          nextWave.push(entry);
        }
      }
      newlyActivated = nextWave;
    }

    // Sort by priority order descending and enforce tokenBudget
    const sorted = [...activated.values()].sort((a, b) => b.order - a.order);
    const kept: LoreEntry[] = [];
    let usedTokens = 0;

    for (const entry of sorted) {
      const tok = estimateRuTokens(entry.content) + 4;
      if (usedTokens + tok <= budget || entry.constant) {
        kept.push(entry);
        usedTokens += tok;
      }
    }

    if (timings && timingsDirty) {
      this.db.setPluginData({
        pluginId: PLUGIN_ID,
        storyId: input.storyId,
        branchId: input.branchId,
        key: timingKey,
        value: timings,
      });
    }

    return {
      before: kept.filter((e) => e.position === 'before'),
      after: kept.filter((e) => e.position === 'after'),
      activatedIds: kept.map((e) => e.id),
    };
  }
}
