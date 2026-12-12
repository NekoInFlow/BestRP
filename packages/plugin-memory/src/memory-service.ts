import type { DbService, EpistemicState, FactKnowledgeRecord } from '@bestrp/plugin-db';
import type { BranchCheckpoint, BranchService } from '@bestrp/plugin-branches';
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

    const summary = await input.summarize(recentSlice);
    return this.branches.saveCheckpoint(input.storyId, input.branchId, summary);
  }

  recallForTurn(input: PerspectiveMemoryInput): RecallForTurnResult {
    const checkpoints = this.branches.listValidCheckpoints(input.storyId, input.branchId);
    const perspective = this.buildPerspectiveMemory(input);
    return {
      checkpoints,
      factLines: perspective.promptLines,
    };
  }
}
