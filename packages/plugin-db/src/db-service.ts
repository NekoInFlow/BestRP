import { Database } from 'bun:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { stemRuForFts } from './russian';
import { runMigrations } from './schema';
import type {
  AddFactInput,
  BranchAncestrySlice,
  BranchRecord,
  DbService,
  EpistemicState,
  EventRecord,
  FactKnowledgeRecord,
  FactRecord,
  FactType,
  PluginDataWriteInput,
  RecordLifecycle,
  SearchFactsDirectorInput,
  SearchFactsInput,
  StoryRecord,
  TrustLevel,
} from './types';

const MAX_SEQ = Number.MAX_SAFE_INTEGER;

/**
 * Sole owner of SQLite in BestRP (AD-1).
 * Uses WAL mode, nested SAVEPOINT transactions, branch ancestry resolution,
 * AD-5 invalidation-only lifecycle, and AD-6 pre-filtered Russian FTS5 search.
 */
export class SqliteDbService implements DbService {
  private readonly db: Database;
  private readonly schemaVersion: number;
  private txDepth = 0;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      mkdirSync(dirname(dbPath), { recursive: true });
    }
    this.db = new Database(dbPath, { create: true });
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.schemaVersion = runMigrations(this.db);
  }

  getSchemaVersion(): number {
    return this.schemaVersion;
  }

  withTransaction<T>(fn: () => T): T {
    const depth = this.txDepth;
    this.txDepth++;

    if (depth === 0) {
      this.db.exec('BEGIN IMMEDIATE');
      try {
        const result = fn();
        this.db.exec('COMMIT');
        return result;
      } catch (err) {
        this.db.exec('ROLLBACK');
        throw err;
      } finally {
        this.txDepth--;
      }
    }

    const sp = `sp_${depth}`;
    this.db.exec(`SAVEPOINT ${sp}`);
    try {
      const result = fn();
      this.db.exec(`RELEASE SAVEPOINT ${sp}`);
      return result;
    } catch (err) {
      this.db.exec(`ROLLBACK TO SAVEPOINT ${sp}`);
      this.db.exec(`RELEASE SAVEPOINT ${sp}`);
      throw err;
    } finally {
      this.txDepth--;
    }
  }

  createStory(input: { id?: string; title: string; meta?: Record<string, unknown> }): StoryRecord {
    const now = Date.now();
    const id = input.id ?? crypto.randomUUID();
    const meta = input.meta ?? {};

    return this.withTransaction(() => {
      this.db
        .query(
          'INSERT INTO stories (id, title, meta_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
        )
        .run(id, input.title, JSON.stringify(meta), now, now);

      // Every story starts with a root 'main' branch
      const mainBranchId = crypto.randomUUID();
      this.db
        .query(
          `INSERT INTO branches (id, story_id, name, parent_branch_id, fork_seq, path_hash, head_seq, created_at)
           VALUES (?, ?, ?, NULL, 0, '', 0, ?)`,
        )
        .run(mainBranchId, id, 'main', now);

      return { id, title: input.title, meta, createdAt: now, updatedAt: now };
    });
  }

  getStory(storyId: string): StoryRecord | null {
    const row = this.db
      .query<
        { id: string; title: string; meta_json: string; created_at: number; updated_at: number },
        [string]
      >('SELECT id, title, meta_json, created_at, updated_at FROM stories WHERE id = ?')
      .get(storyId);

    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      meta: JSON.parse(row.meta_json) as Record<string, unknown>,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  listStories(): StoryRecord[] {
    const rows = this.db
      .query<
        { id: string; title: string; meta_json: string; created_at: number; updated_at: number },
        []
      >('SELECT id, title, meta_json, created_at, updated_at FROM stories ORDER BY updated_at DESC')
      .all();

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      meta: JSON.parse(row.meta_json) as Record<string, unknown>,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  getMainBranch(storyId: string): BranchRecord | null {
    const row = this.db
      .query<BranchRow, [string]>(
        `SELECT id, story_id, name, parent_branch_id, fork_seq, path_hash, head_seq, created_at
         FROM branches WHERE story_id = ? AND parent_branch_id IS NULL LIMIT 1`,
      )
      .get(storyId);
    return row ? mapBranch(row) : null;
  }

  getBranch(branchId: string): BranchRecord | null {
    const row = this.db
      .query<BranchRow, [string]>(
        `SELECT id, story_id, name, parent_branch_id, fork_seq, path_hash, head_seq, created_at
         FROM branches WHERE id = ?`,
      )
      .get(branchId);
    return row ? mapBranch(row) : null;
  }

  listBranches(storyId: string): BranchRecord[] {
    const rows = this.db
      .query<BranchRow, [string]>(
        `SELECT id, story_id, name, parent_branch_id, fork_seq, path_hash, head_seq, created_at
         FROM branches WHERE story_id = ? ORDER BY created_at ASC`,
      )
      .all(storyId);
    return rows.map(mapBranch);
  }

  createBranch(input: {
    id?: string;
    storyId: string;
    name: string;
    parentBranchId: string;
    forkSeq: number;
    pathHash: string;
  }): BranchRecord {
    const now = Date.now();
    const id = input.id ?? crypto.randomUUID();
    this.db
      .query(
        `INSERT INTO branches (id, story_id, name, parent_branch_id, fork_seq, path_hash, head_seq, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        input.storyId,
        input.name,
        input.parentBranchId,
        input.forkSeq,
        input.pathHash,
        input.forkSeq,
        now,
      );

    return {
      id,
      storyId: input.storyId,
      name: input.name,
      parentBranchId: input.parentBranchId,
      forkSeq: input.forkSeq,
      pathHash: input.pathHash,
      headSeq: input.forkSeq,
      createdAt: now,
    };
  }

  getBranchAncestry(branchId: string): BranchAncestrySlice[] {
    const slices: BranchAncestrySlice[] = [];
    const seen = new Set<string>();
    let currentId: string | null = branchId;
    let maxSeq = MAX_SEQ;

    while (currentId && !seen.has(currentId)) {
      seen.add(currentId);
      const branch = this.getBranch(currentId);
      if (!branch) break;
      slices.push({ branchId: branch.id, maxSeq });
      maxSeq = branch.forkSeq;
      currentId = branch.parentBranchId;
    }

    return slices;
  }

  appendEvent(input: {
    id?: string;
    storyId: string;
    branchId: string;
    kind: string;
    actorId?: string | null;
    payload: unknown;
  }): EventRecord {
    const now = Date.now();
    const id = input.id ?? crypto.randomUUID();

    return this.withTransaction(() => {
      const branch = this.getBranch(input.branchId);
      if (!branch) {
        throw new Error(`Branch "${input.branchId}" not found`);
      }

      const nextSeq = branch.headSeq + 1;
      this.db
        .query(
          `INSERT INTO events (id, story_id, branch_id, seq, kind, actor_id, payload_json, lifecycle, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
        )
        .run(
          id,
          input.storyId,
          input.branchId,
          nextSeq,
          input.kind,
          input.actorId ?? null,
          JSON.stringify(input.payload),
          now,
        );

      this.db
        .query('UPDATE branches SET head_seq = ? WHERE id = ?')
        .run(nextSeq, input.branchId);

      return {
        id,
        storyId: input.storyId,
        branchId: input.branchId,
        seq: nextSeq,
        kind: input.kind,
        actorId: input.actorId ?? null,
        payload: input.payload,
        lifecycle: 'active' as const,
        createdAt: now,
      };
    });
  }

  listEvents(storyId: string, branchId: string): EventRecord[] {
    const ancestry = this.getBranchAncestry(branchId);
    if (ancestry.length === 0) return [];

    const clauses = ancestry.map(() => '(branch_id = ? AND seq <= ?)').join(' OR ');
    const params: (string | number)[] = [storyId];
    for (const slice of ancestry) {
      params.push(slice.branchId, slice.maxSeq);
    }

    const rows = this.db
      .query<EventRow, (string | number)[]>(
        `SELECT id, story_id, branch_id, seq, kind, actor_id, payload_json, lifecycle, created_at
         FROM events
         WHERE story_id = ? AND lifecycle = 'active' AND (${clauses})
         ORDER BY seq ASC, created_at ASC`,
      )
      .all(...params);

    return rows.map(mapEvent);
  }

  addFact(input: AddFactInput): FactRecord {
    const now = Date.now();
    const id = crypto.randomUUID();
    const stemmed = stemRuForFts(input.content);

    return this.withTransaction(() => {
      const branch = this.getBranch(input.branchId);
      if (!branch) {
        throw new Error(`Branch "${input.branchId}" not found`);
      }
      const createdSeq = input.createdSeq ?? branch.headSeq;
      const validFromSeq = input.validFromSeq ?? createdSeq;

      this.db
        .query(
          `INSERT INTO facts
             (id, story_id, branch_id, created_seq, content, stemmed_content, fact_type, trust_level, lifecycle, is_public, valid_from_seq, episode_event_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`,
        )
        .run(
          id,
          input.storyId,
          input.branchId,
          createdSeq,
          input.content,
          stemmed,
          input.factType,
          input.trustLevel,
          input.isPublic ? 1 : 0,
          validFromSeq,
          input.episodeEventId ?? null,
          now,
        );

      this.db
        .query('INSERT INTO facts_fts (fact_id, stemmed_content) VALUES (?, ?)')
        .run(id, stemmed);

      if (input.knowledge && input.knowledge.length > 0) {
        const stmt = this.db.query(
          `INSERT INTO fact_knowledge
             (id, fact_id, story_id, branch_id, holder_id, epistemic_state, source_holder, source_event_id, contradicts_canon, learned_at_seq, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        );

        for (const k of input.knowledge) {
          stmt.run(
            crypto.randomUUID(),
            id,
            input.storyId,
            input.branchId,
            k.holderId,
            k.epistemicState,
            k.sourceHolder ?? null,
            k.sourceEventId ?? null,
            k.contradictsCanon ? 1 : 0,
            createdSeq,
            now,
          );
        }
      }

      return {
        id,
        storyId: input.storyId,
        branchId: input.branchId,
        createdSeq,
        content: input.content,
        factType: input.factType,
        trustLevel: input.trustLevel,
        lifecycle: 'active' as const,
        isPublic: input.isPublic,
        invalidatedAtSeq: null,
        invalidationReason: null,
        validFromSeq,
        episodeEventId: input.episodeEventId ?? null,
        createdAt: now,
      };
    });
  }

  getFactById(factId: string, branchId?: string): FactRecord | null {
    const row = this.db
      .query<FactRow, [string]>(
        `SELECT id, story_id, branch_id, created_seq, content, fact_type, trust_level, lifecycle, is_public, invalidated_at_seq, invalidation_reason, valid_from_seq, episode_event_id, created_at
         FROM facts WHERE id = ?`,
      )
      .get(factId);
    if (!row) return null;

    const base = mapFact(row);
    const targetBranch = branchId ?? base.branchId;
    const ancestry = this.getBranchAncestry(targetBranch);
    if (ancestry.length === 0) return base;

    const invClause = ancestry.map(() => '(branch_id = ? AND seq <= ?)').join(' OR ');
    const params: (string | number)[] = [factId];
    for (const s of ancestry) params.push(s.branchId, s.maxSeq);

    const inv = this.db
      .query<{ seq: number; reason: string | null }, (string | number)[]>(
        `SELECT seq, reason FROM fact_invalidations
         WHERE fact_id = ? AND (${invClause})
         ORDER BY seq DESC, created_at DESC LIMIT 1`,
      )
      .get(...params);

    if (!inv) return base;
    return {
      ...base,
      lifecycle: 'invalidated',
      invalidatedAtSeq: inv.seq,
      invalidationReason: inv.reason,
    };
  }

  listActiveFacts(storyId: string, branchId: string): FactRecord[] {
    const ancestry = this.getBranchAncestry(branchId);
    if (ancestry.length === 0) return [];

    const branchClause = ancestry.map(() => '(f.branch_id = ? AND f.created_seq <= ?)').join(' OR ');
    const invClause = ancestry.map(() => '(fi.branch_id = ? AND fi.seq <= ?)').join(' OR ');
    const params: (string | number)[] = [storyId];
    for (const s of ancestry) params.push(s.branchId, s.maxSeq);
    for (const s of ancestry) params.push(s.branchId, s.maxSeq);

    const rows = this.db
      .query<FactRow, (string | number)[]>(
        `SELECT f.id, f.story_id, f.branch_id, f.created_seq, f.content, f.fact_type, f.trust_level,
                f.lifecycle, f.is_public, f.invalidated_at_seq, f.invalidation_reason, f.valid_from_seq, f.episode_event_id, f.created_at
         FROM facts f
         WHERE f.story_id = ?
           AND f.lifecycle = 'active'
           AND (${branchClause})
           AND NOT EXISTS (
             SELECT 1 FROM fact_invalidations fi
             WHERE fi.fact_id = f.id AND (${invClause})
           )
         ORDER BY f.created_at DESC`,
      )
      .all(...params);

    return rows.map(mapFact);
  }

  factsValidAt(input: { storyId: string; branchId: string; seq: number }): FactRecord[] {
    const ancestry = this.getBranchAncestry(input.branchId);
    if (ancestry.length === 0) return [];

    // Каждый предок ограничен и своим концом, и запрошенным ходом.
    const slices = ancestry.map((s) => ({
      branchId: s.branchId,
      maxSeq: Math.min(s.maxSeq, input.seq),
    }));

    const branchClause = slices.map(() => '(f.branch_id = ? AND f.created_seq <= ?)').join(' OR ');
    const invClause = slices.map(() => '(fi.branch_id = ? AND fi.seq <= ?)').join(' OR ');

    const params: (string | number)[] = [input.storyId];
    for (const s of slices) params.push(s.branchId, s.maxSeq);
    params.push(input.seq);
    for (const s of slices) params.push(s.branchId, s.maxSeq);

    const rows = this.db
      .query<FactRow, (string | number)[]>(
        `SELECT f.id, f.story_id, f.branch_id, f.created_seq, f.content, f.fact_type, f.trust_level,
                f.lifecycle, f.is_public, f.invalidated_at_seq, f.invalidation_reason,
                f.valid_from_seq, f.episode_event_id, f.created_at
         FROM facts f
         WHERE f.story_id = ?
           AND (${branchClause})
           AND f.valid_from_seq <= ?
           AND NOT EXISTS (
             SELECT 1 FROM fact_invalidations fi
             WHERE fi.fact_id = f.id AND (${invClause})
           )
         ORDER BY f.created_at DESC`,
      )
      .all(...params);

    return rows.map(mapFact);
  }

  invalidateFact(
    factId: string,
    options: { branchId: string; reason?: string; seq?: number },
  ): void {
    // AD-5 + branch isolation: append a branch-scoped invalidation record instead of mutating/deleting shared facts
    const branch = this.getBranch(options.branchId);
    if (!branch) {
      throw new Error(`Branch "${options.branchId}" not found`);
    }
    const seq = options.seq ?? branch.headSeq;
    this.db
      .query(
        `INSERT INTO fact_invalidations (id, fact_id, branch_id, seq, reason, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(crypto.randomUUID(), factId, options.branchId, seq, options.reason ?? null, Date.now());
  }

  setFactKnowledge(input: {
    storyId: string;
    branchId: string;
    factId: string;
    holderId: string;
    epistemicState: EpistemicState;
    sourceHolder?: string;
    sourceEventId?: string;
    contradictsCanon?: boolean;
  }): FactKnowledgeRecord {
    const branch = this.getBranch(input.branchId);
    if (!branch) {
      throw new Error(`Branch "${input.branchId}" not found`);
    }
    const now = Date.now();
    const id = crypto.randomUUID();
    const learnedAtSeq = branch.headSeq;

    this.db
      .query(
        `INSERT INTO fact_knowledge
           (id, fact_id, story_id, branch_id, holder_id, epistemic_state, source_holder, source_event_id, contradicts_canon, learned_at_seq, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        input.factId,
        input.storyId,
        input.branchId,
        input.holderId,
        input.epistemicState,
        input.sourceHolder ?? null,
        input.sourceEventId ?? null,
        input.contradictsCanon ? 1 : 0,
        learnedAtSeq,
        now,
      );

    return {
      id,
      factId: input.factId,
      storyId: input.storyId,
      branchId: input.branchId,
      holderId: input.holderId,
      epistemicState: input.epistemicState,
      sourceHolder: input.sourceHolder ?? null,
      sourceEventId: input.sourceEventId ?? null,
      contradictsCanon: Boolean(input.contradictsCanon),
      learnedAtSeq,
      createdAt: now,
    };
  }

  listKnowledgeForViewer(
    storyId: string,
    branchId: string,
    holderId: string,
  ): FactKnowledgeRecord[] {
    const ancestry = this.getBranchAncestry(branchId);
    if (ancestry.length === 0) return [];

    // Resolve latest knowledge record per fact_id walking leaf -> root
    const latestByFact = new Map<string, FactKnowledgeRecord>();
    for (const slice of ancestry) {
      const rows = this.db
        .query<
          {
            id: string;
            fact_id: string;
            story_id: string;
            branch_id: string;
            holder_id: string;
            epistemic_state: string;
            source_holder: string | null;
            source_event_id: string | null;
            contradicts_canon: number;
            learned_at_seq: number;
            created_at: number;
          },
          [string, string, string, number]
        >(
          `SELECT id, fact_id, story_id, branch_id, holder_id, epistemic_state, source_holder,
                  source_event_id, contradicts_canon, learned_at_seq, created_at
           FROM fact_knowledge
           WHERE story_id = ? AND branch_id = ? AND holder_id = ? AND learned_at_seq <= ?
           ORDER BY learned_at_seq DESC, created_at DESC, rowid DESC`,
        )
        .all(storyId, slice.branchId, holderId, slice.maxSeq);

      for (const r of rows) {
        if (!latestByFact.has(r.fact_id)) {
          latestByFact.set(r.fact_id, {
            id: r.id,
            factId: r.fact_id,
            storyId: r.story_id,
            branchId: r.branch_id,
            holderId: r.holder_id,
            epistemicState: r.epistemic_state as EpistemicState,
            sourceHolder: r.source_holder,
            sourceEventId: r.source_event_id,
            contradictsCanon: r.contradicts_canon === 1,
            learnedAtSeq: r.learned_at_seq,
            createdAt: r.created_at,
          });
        }
      }
    }

    return [...latestByFact.values()];
  }

  searchFacts(input: SearchFactsInput): FactRecord[] {
    const ancestry = this.getBranchAncestry(input.branchId);
    if (ancestry.length === 0) return [];

    // AD-6: strictly pre-filter visible & non-invalidated candidate IDs BEFORE FTS5 ranking!
    const branchClause = ancestry.map(() => '(f.branch_id = ? AND f.created_seq <= ?)').join(' OR ');
    const invClause = ancestry.map(() => '(fi.branch_id = ? AND fi.seq <= ?)').join(' OR ');
    const knowledgeBranchClause = ancestry
      .map(() => '(fk.branch_id = ? AND fk.learned_at_seq <= ?)')
      .join(' OR ');

    const candidateParams: (string | number)[] = [input.storyId];
    for (const s of ancestry) candidateParams.push(s.branchId, s.maxSeq);
    for (const s of ancestry) candidateParams.push(s.branchId, s.maxSeq);
    candidateParams.push(input.viewerId);
    for (const s of ancestry) candidateParams.push(s.branchId, s.maxSeq);

    const allowedRows = this.db
      .query<{ id: string }, (string | number)[]>(
        `SELECT f.id
         FROM facts f
         WHERE f.story_id = ?
           AND f.lifecycle = 'active'
           AND (${branchClause})
           AND NOT EXISTS (
             SELECT 1 FROM fact_invalidations fi
             WHERE fi.fact_id = f.id AND (${invClause})
           )
           AND (
             f.is_public = 1
             OR EXISTS (
               SELECT 1 FROM fact_knowledge fk
               WHERE fk.fact_id = f.id
                 AND fk.holder_id = ?
                 AND fk.epistemic_state != 'unknown'
                 AND (${knowledgeBranchClause})
             )
           )`,
      )
      .all(...candidateParams);

    const allowedIds = allowedRows.map((r) => r.id);
    if (allowedIds.length === 0) return [];

    return this.runFtsOnAllowedIds(allowedIds, input.query, input.limit ?? 20);
  }

  searchFactsAsDirector(input: SearchFactsDirectorInput): FactRecord[] {
    const ancestry = this.getBranchAncestry(input.branchId);
    if (ancestry.length === 0) return [];

    const branchClause = ancestry.map(() => '(f.branch_id = ? AND f.created_seq <= ?)').join(' OR ');
    const invClause = ancestry.map(() => '(fi.branch_id = ? AND fi.seq <= ?)').join(' OR ');
    const params: (string | number)[] = [input.storyId];
    for (const s of ancestry) params.push(s.branchId, s.maxSeq);
    for (const s of ancestry) params.push(s.branchId, s.maxSeq);

    const allowedIds = this.db
      .query<{ id: string }, (string | number)[]>(
        `SELECT f.id FROM facts f
         WHERE f.story_id = ?
           AND f.lifecycle = 'active'
           AND (${branchClause})
           AND NOT EXISTS (
             SELECT 1 FROM fact_invalidations fi
             WHERE fi.fact_id = f.id AND (${invClause})
           )`,
      )
      .all(...params)
      .map((r) => r.id);

    if (allowedIds.length === 0) return [];
    return this.runFtsOnAllowedIds(allowedIds, input.query, input.limit ?? 20);
  }

  setSetting(key: string, value: unknown, options: { isSecret?: boolean } = {}): void {
    const now = Date.now();
    this.db
      .query(
        `INSERT INTO settings (key, value_json, is_secret, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           value_json = excluded.value_json,
           is_secret = excluded.is_secret,
           updated_at = excluded.updated_at`,
      )
      .run(key, JSON.stringify(value), options.isSecret ? 1 : 0, now);
  }

  getSetting<T = unknown>(key: string): T | undefined {
    const row = this.db
      .query<{ value_json: string }, [string]>('SELECT value_json FROM settings WHERE key = ?')
      .get(key);
    return row ? (JSON.parse(row.value_json) as T) : undefined;
  }

  getPublicSettings(): Record<string, unknown> {
    const rows = this.db
      .query<{ key: string; value_json: string }, []>(
        'SELECT key, value_json FROM settings WHERE is_secret = 0',
      )
      .all();
    const out: Record<string, unknown> = {};
    for (const row of rows) {
      out[row.key] = JSON.parse(row.value_json);
    }
    return out;
  }

  setPluginData(input: PluginDataWriteInput): void {
    const now = Date.now();
    const branch = this.getBranch(input.branchId);
    if (!branch) {
      throw new Error(`Branch "${input.branchId}" not found`);
    }
    const seq = input.seq ?? branch.headSeq;

    this.db
      .query(
        `INSERT INTO plugin_data (id, plugin_id, story_id, branch_id, data_key, value_json, seq, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        crypto.randomUUID(),
        input.pluginId,
        input.storyId,
        input.branchId,
        input.key,
        JSON.stringify(input.value),
        seq,
        now,
      );
  }

  getPluginData<T = unknown>(
    pluginId: string,
    storyId: string,
    branchId: string,
    key: string,
  ): T | undefined {
    // Walk leaf -> root so local branch overrides shadow inherited parent values cleanly
    const ancestry = this.getBranchAncestry(branchId);
    for (const slice of ancestry) {
      const row = this.db
        .query<{ value_json: string }, [string, string, string, string, number]>(
          `SELECT value_json
           FROM plugin_data
           WHERE plugin_id = ?
             AND story_id = ?
             AND branch_id = ?
             AND data_key = ?
             AND seq <= ?
           ORDER BY seq DESC, updated_at DESC, rowid DESC
           LIMIT 1`,
        )
        .get(pluginId, storyId, slice.branchId, key, slice.maxSeq);

      if (row) {
        return JSON.parse(row.value_json) as T;
      }
    }
    return undefined;
  }

  close(): void {
    this.db.close();
  }

  private runFtsOnAllowedIds(allowedIds: string[], rawQuery: string, limit: number): FactRecord[] {
    const stemmedTokens = stemRuForFts(rawQuery).split(' ').filter(Boolean);
    if (stemmedTokens.length === 0) return [];

    const ftsQuery = stemmedTokens.map((t) => `"${t}"`).join(' OR ');
    const placeholders = allowedIds.map(() => '?').join(', ');

    const rows = this.db
      .query<FactRow, (string | number)[]>(
        `SELECT f.id, f.story_id, f.branch_id, f.created_seq, f.content, f.fact_type, f.trust_level,
                f.lifecycle, f.is_public, f.invalidated_at_seq, f.invalidation_reason, f.valid_from_seq, f.episode_event_id, f.created_at
         FROM facts_fts
         JOIN facts f ON f.id = facts_fts.fact_id
         WHERE facts_fts MATCH ?
           AND facts_fts.fact_id IN (${placeholders})
         ORDER BY bm25(facts_fts) ASC
         LIMIT ?`,
      )
      .all(ftsQuery, ...allowedIds, limit);

    return rows.map(mapFact);
  }
}

interface BranchRow {
  id: string;
  story_id: string;
  name: string;
  parent_branch_id: string | null;
  fork_seq: number;
  path_hash: string;
  head_seq: number;
  created_at: number;
}

interface EventRow {
  id: string;
  story_id: string;
  branch_id: string;
  seq: number;
  kind: string;
  actor_id: string | null;
  payload_json: string;
  lifecycle: string;
  created_at: number;
}

interface FactRow {
  id: string;
  story_id: string;
  branch_id: string;
  created_seq: number;
  content: string;
  fact_type: string;
  trust_level: string;
  lifecycle: string;
  is_public: number;
  invalidated_at_seq: number | null;
  invalidation_reason: string | null;
  valid_from_seq: number | null;
  episode_event_id: string | null;
  created_at: number;
}

function mapBranch(row: BranchRow): BranchRecord {
  return {
    id: row.id,
    storyId: row.story_id,
    name: row.name,
    parentBranchId: row.parent_branch_id,
    forkSeq: row.fork_seq,
    pathHash: row.path_hash,
    headSeq: row.head_seq,
    createdAt: row.created_at,
  };
}

function mapEvent(row: EventRow): EventRecord {
  return {
    id: row.id,
    storyId: row.story_id,
    branchId: row.branch_id,
    seq: row.seq,
    kind: row.kind,
    actorId: row.actor_id,
    payload: JSON.parse(row.payload_json),
    lifecycle: row.lifecycle as RecordLifecycle,
    createdAt: row.created_at,
  };
}

function mapFact(row: FactRow): FactRecord {
  return {
    id: row.id,
    storyId: row.story_id,
    branchId: row.branch_id,
    createdSeq: row.created_seq,
    content: row.content,
    factType: row.fact_type as FactType,
    trustLevel: row.trust_level as TrustLevel,
    lifecycle: row.lifecycle as RecordLifecycle,
    isPublic: row.is_public === 1,
    invalidatedAtSeq: row.invalidated_at_seq,
    invalidationReason: row.invalidation_reason,
    validFromSeq: row.valid_from_seq ?? row.created_seq,
    episodeEventId: row.episode_event_id,
    createdAt: row.created_at,
  };
}
