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
    const secHit = entry.secondaryKeys.some((k) => keyMatchesTokens(k, tokens, rawLower));
    const logic = entry.secondaryLogic ?? 'and_any';
    if (logic === 'and_any' && !secHit) return false;
    if (logic === 'not_any' && secHit) return false;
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
    next.push({ ...entry, enabled: entry.enabled !== false });
    this.db.setPluginData({
      pluginId: PLUGIN_ID,
      storyId,
      branchId,
      key: DATA_KEY,
      value: next,
    });
  }

  deleteEntry(storyId: string, branchId: string, entryId: string): void {
    const next = this.listEntries(storyId, branchId).filter((e) => e.id !== entryId);
    this.db.setPluginData({
      pluginId: PLUGIN_ID,
      storyId,
      branchId,
      key: DATA_KEY,
      value: next,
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

    // Pass 0: constant entries
    for (const entry of eligible) {
      if (entry.constant) {
        activated.set(entry.id, entry);
      }
    }

    // Pass 1: direct match against scanText
    for (const entry of eligible) {
      if (activated.has(entry.id)) continue;
      if (entryMatchesText(entry, input.scanText)) {
        activated.set(entry.id, entry);
        newlyActivated.push(entry);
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

    return {
      before: kept.filter((e) => e.position === 'before'),
      after: kept.filter((e) => e.position === 'after'),
      activatedIds: kept.map((e) => e.id),
    };
  }
}
