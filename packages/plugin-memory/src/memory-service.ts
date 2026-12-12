import type { DbService, EpistemicState, FactKnowledgeRecord } from '@bestrp/plugin-db';
import {
  CHECKPOINT_SECTION_LABELS,
  CHECKPOINT_SECTION_ORDER,
  type BranchCheckpoint,
  type BranchService,
  type CheckpointSectionKey,
  type CheckpointSections,
} from '@bestrp/plugin-branches';
import type {
  HoldsResult,
  MaybeCheckpointInput,
  MemoryService,
  PerspectiveMemoryInput,
  PerspectiveMemoryResult,
  RecallForTurnResult,
  RecordKnowledgeInput,
  ScenePerspectiveInput,
} from './types';

function buildLatestKnowledgeMap(records: FactKnowledgeRecord[]): Map<string, FactKnowledgeRecord> {
  const map = new Map<string, FactKnowledgeRecord>();
  for (const rec of records) {
    const prev = map.get(rec.factId);
    if (
      !prev ||
      rec.learnedAtSeq > prev.learnedAtSeq ||
      (rec.learnedAtSeq === prev.learnedAtSeq && rec.createdAt >= prev.createdAt)
    ) {
      map.set(rec.factId, rec);
    }
  }
  return map;
}

/** Pyre `kMaxCheckpointsInPrompt = 5` и `kRecapCharBudget = 9000`. */
export const RECAP_PROMPT_LIMIT = 5;
export const RECAP_CHAR_BUDGET = 9_000;

export interface RecapSelectionOptions {
  readonly limit?: number;
  readonly charBudget?: number;
}

/**
 * Отбор чекпойнтов для промпта по готовым константам Pyre:
 * не больше 5, самый свежий — целиком, остальные пока влезают в бюджет.
 */
export function selectRecapForPrompt(
  checkpoints: readonly BranchCheckpoint[],
  options: RecapSelectionOptions = {},
): BranchCheckpoint[] {
  const limit = options.limit ?? RECAP_PROMPT_LIMIT;
  const charBudget = options.charBudget ?? RECAP_CHAR_BUDGET;

  const ordered = [...checkpoints]
    .sort((a, b) => a.anchorSeq - b.anchorSeq || a.createdAt - b.createdAt)
    .slice(-limit)
    .reverse();

  const chosen: BranchCheckpoint[] = [];
  let used = 0;

  for (const [index, cp] of ordered.entries()) {
    const size = cp.summary.length;
    // alwaysWholeNewest: самый свежий не режется и не отбрасывается
    if (index === 0) {
      chosen.push(cp);
      used += size;
      continue;
    }
    if (used + size > charBudget) break;
    chosen.push(cp);
    used += size;
  }

  return chosen.reverse();
}

/**
 * Порог против чрезмерного сжатия — NextTavern, корпус 09 §8.4 / 25 §43:
 * исходник ≥ 20 000 → сводка не короче 12 000; иначе не короче 5%.
 */
export function minDetailedSummaryChars(sourceChars: number): number {
  const fivePercent = Math.round(sourceChars * 0.05);
  return sourceChars >= 20_000 ? Math.max(12_000, fivePercent) : fivePercent;
}

/** Все восемь секций обязательны: нет хоть одной — сводка не коммитится. */
export function validateDetailedSummary(
  sections: Partial<CheckpointSections>,
  sourceChars: number,
): { ok: boolean; missing: CheckpointSectionKey[]; chars: number } {
  const missing = CHECKPOINT_SECTION_ORDER.filter((key) => !(sections[key] ?? '').trim());
  if (missing.length > 0) return { ok: false, missing, chars: 0 };

  const chars = CHECKPOINT_SECTION_ORDER.reduce(
    (sum, key) => sum + (sections[key] ?? '').trim().length,
    0,
  );
  return { ok: chars >= minDetailedSummaryChars(sourceChars), missing: [], chars };
}

export function renderCheckpointSections(sections: CheckpointSections): string {
  return CHECKPOINT_SECTION_ORDER.map(
    (key, index) => `${index + 1}. ${CHECKPOINT_SECTION_LABELS[key]}: ${sections[key].trim()}`,
  ).join('\n');
}

/** Разбор нумерованного ответа модели «1. ... 2. ...» в восемь секций. */
export function parseCheckpointSections(text: string): Partial<CheckpointSections> {
  const result: Partial<Record<CheckpointSectionKey, string>> = {};
  let current: CheckpointSectionKey | null = null;

  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;

    const numbered = line.match(/^(\d{1,2})[).:\-]\s*(.*)$/);
    const index = numbered ? Number(numbered[1]) - 1 : -1;

    if (numbered && index >= 0 && index < CHECKPOINT_SECTION_ORDER.length) {
      current = CHECKPOINT_SECTION_ORDER[index]!;
      let value = numbered[2]!.trim();

      // Модель часто повторяет название секции — срезаем его, чтобы в промпт не шло дважды.
      const colon = value.indexOf(':');
      if (colon > 0) {
        const head = value.slice(0, colon).trim().toLowerCase();
        if (head === CHECKPOINT_SECTION_LABELS[current].toLowerCase()) {
          value = value.slice(colon + 1).trim();
        }
      }

      result[current] = value;
      continue;
    }

    if (current) {
      result[current] = `${result[current] ?? ''} ${line}`.trim();
    }
  }

  return result;
}

const EPISTEMIC_PREFIX: Record<EpistemicState, string> = {
  knows: '',
  unknown: '',
  hides: '[СКРЫВАЕТ] ',
  suspects: '[ПОДОЗРЕВАЕТ] ',
  false_belief: '[ОШИБОЧНО ВЕРИТ] ',
};

/**
 * Epistemic 5-state Memory + Pyre-style Periodic Checkpoints (files 17, 28 [О] + AD-4/AD-5/AD-6).
 * Strictly enforces perspective-scoped retrieval BEFORE prompt construction.
 */
export class EpistemicMemoryService implements MemoryService {
  constructor(
    private readonly db: DbService,
    private readonly branches: BranchService,
  ) {}

  recordKnowledge(input: RecordKnowledgeInput) {
    return this.db.setFactKnowledge({
      storyId: input.storyId,
      branchId: input.branchId,
      factId: input.factId,
      holderId: input.holderId,
      epistemicState: input.state,
      sourceHolder: input.sourceHolder,
      sourceEventId: input.sourceEventId,
      contradictsCanon: input.contradictsCanon,
    });
  }

  holds(storyId: string, branchId: string, holderId: string, factId: string): HoldsResult {
    const fact = this.db.getFactById(factId, branchId);
    if (!fact || fact.lifecycle !== 'active') {
      return { holds: false, state: 'unknown', sourceHolder: null, contradictsCanon: false };
    }

    const latest = buildLatestKnowledgeMap(
      this.db.listKnowledgeForViewer(storyId, branchId, holderId),
    );
    const match = latest.get(factId);

    if (match) {
      return {
        holds: match.epistemicState !== 'unknown',
        state: match.epistemicState,
        sourceHolder: match.sourceHolder,
        contradictsCanon: match.contradictsCanon,
      };
    }

    if (fact.isPublic) {
      return { holds: true, state: 'knows', sourceHolder: 'public', contradictsCanon: false };
    }

    return { holds: false, state: 'unknown', sourceHolder: null, contradictsCanon: false };
  }

  buildPerspectiveMemory(input: PerspectiveMemoryInput): PerspectiveMemoryResult {
    // AD-6: db.searchFacts ALREADY pre-filters visible facts BEFORE FTS5 ranking!
    const matchedFacts = this.db.searchFacts({
      storyId: input.storyId,
      branchId: input.branchId,
      viewerId: input.viewerId,
      query: input.query,
      limit: input.limit ?? 10,
    });

    const knowledgeByFact = buildLatestKnowledgeMap(
      this.db.listKnowledgeForViewer(input.storyId, input.branchId, input.viewerId),
    );

    const facts: PerspectiveMemoryResult['facts'] = [];
    const promptLines: string[] = [];

    for (const fact of matchedFacts) {
      const k = knowledgeByFact.get(fact.id);
      const state: EpistemicState = k?.epistemicState ?? (fact.isPublic ? 'knows' : 'unknown');
      if (state === 'unknown') continue;

      facts.push({ fact, state, sourceHolder: k?.sourceHolder ?? (fact.isPublic ? 'public' : null) });
      promptLines.push(`${EPISTEMIC_PREFIX[state]}${fact.content}`);
    }

    return { viewerId: input.viewerId, facts, promptLines };
  }

  buildScenePerspective(input: ScenePerspectiveInput): string[] {
    const lines: string[] = [];
    const seen = new Set<string>();
    const limit = input.limitPerActor ?? 4;

    for (const actor of input.actors) {
      const perspective = this.buildPerspectiveMemory({
        storyId: input.storyId,
        branchId: input.branchId,
        viewerId: actor.id,
        query: input.query,
        limit,
      });

      for (const item of perspective.facts) {
        if (item.fact.isPublic) continue;
        const key = `${actor.id}:${item.fact.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        lines.push(`${actor.name} — ${EPISTEMIC_PREFIX[item.state]}${item.fact.content}`);
      }
    }

    return lines;
  }

  async maybeCreateCheckpoint(input: MaybeCheckpointInput): Promise<BranchCheckpoint | null> {
    const narrativeEvents = this.db
      .listEvents(input.storyId, input.branchId)
      .filter((e) => e.kind === 'narrative');

    if (narrativeEvents.length === 0 || narrativeEvents.length % input.everyNTurns !== 0) {
      return null;
    }

    const recentSlice = narrativeEvents
      .slice(-input.everyNTurns)
      .map((e) => {
        const p = e.payload as { text?: string };
        return typeof p?.text === 'string' ? p.text : '';
      })
      .filter(Boolean);

    const sourceChars = recentSlice.join('\n').length;
    const result = await input.summarize(recentSlice);

    if (typeof result === 'string') {
      return this.branches.saveCheckpoint(input.storyId, input.branchId, result);
    }

    const check = validateDetailedSummary(result.sections, sourceChars);
    // Контракт NextTavern: неполная сводка не коммитится — старые чекпойнты остаются.
    if (!check.ok) return null;

    const sections = result.sections;
    return this.branches.saveCheckpoint(
      input.storyId,
      input.branchId,
      renderCheckpointSections(sections),
      sections,
    );
  }

  recallForTurn(input: PerspectiveMemoryInput): RecallForTurnResult {
    const checkpoints = selectRecapForPrompt(
      this.branches.listValidCheckpoints(input.storyId, input.branchId),
    );
    const perspective = this.buildPerspectiveMemory(input);
    return {
      checkpoints,
      factLines: perspective.promptLines,
    };
  }
}
