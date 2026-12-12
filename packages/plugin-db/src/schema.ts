import type { Database } from 'bun:sqlite';

interface Migration {
  readonly version: number;
  readonly up: (db: Database) => void;
}

const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS stories (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          meta_json TEXT NOT NULL DEFAULT '{}',
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );

        -- Pyre-style branch tree: parent_branch_id + fork_seq + path_hash (file 17 [О])
        CREATE TABLE IF NOT EXISTS branches (
          id TEXT PRIMARY KEY,
          story_id TEXT NOT NULL REFERENCES stories(id),
          name TEXT NOT NULL,
          parent_branch_id TEXT REFERENCES branches(id),
          fork_seq INTEGER NOT NULL DEFAULT 0,
          path_hash TEXT NOT NULL DEFAULT '',
          head_seq INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_branches_story ON branches(story_id);

        -- Append-only event log (AD-5: invalidation instead of deletion)
        CREATE TABLE IF NOT EXISTS events (
          id TEXT PRIMARY KEY,
          story_id TEXT NOT NULL REFERENCES stories(id),
          branch_id TEXT NOT NULL REFERENCES branches(id),
          seq INTEGER NOT NULL,
          kind TEXT NOT NULL,
          actor_id TEXT,
          payload_json TEXT NOT NULL,
          lifecycle TEXT NOT NULL DEFAULT 'active',
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_events_branch_seq ON events(story_id, branch_id, seq);

        -- Facts with 3 independent axes: fact_type != trust_level != lifecycle (AD-4, AD-5)
        CREATE TABLE IF NOT EXISTS facts (
          id TEXT PRIMARY KEY,
          story_id TEXT NOT NULL REFERENCES stories(id),
          branch_id TEXT NOT NULL REFERENCES branches(id),
          created_seq INTEGER NOT NULL,
          content TEXT NOT NULL,
          stemmed_content TEXT NOT NULL,
          fact_type TEXT NOT NULL,
          trust_level TEXT NOT NULL,
          lifecycle TEXT NOT NULL DEFAULT 'active',
          is_public INTEGER NOT NULL DEFAULT 0,
          invalidated_at_seq INTEGER,
          invalidation_reason TEXT,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_facts_story_branch ON facts(story_id, branch_id, lifecycle);

        CREATE VIRTUAL TABLE IF NOT EXISTS facts_fts USING fts5(
          fact_id UNINDEXED,
          stemmed_content,
          tokenize='unicode61'
        );

        -- Append-only branch-scoped invalidations (AD-5 + branch isolation)
        CREATE TABLE IF NOT EXISTS fact_invalidations (
          id TEXT PRIMARY KEY,
          fact_id TEXT NOT NULL REFERENCES facts(id),
          branch_id TEXT NOT NULL REFERENCES branches(id),
          seq INTEGER NOT NULL,
          reason TEXT,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_fact_invalidations_lookup ON fact_invalidations(fact_id, branch_id, seq);

        -- Umwelt-style knowledge & visibility table (file 28 [О], AD-6)
        CREATE TABLE IF NOT EXISTS fact_knowledge (
          id TEXT PRIMARY KEY,
          fact_id TEXT NOT NULL REFERENCES facts(id),
          story_id TEXT NOT NULL REFERENCES stories(id),
          branch_id TEXT NOT NULL REFERENCES branches(id),
          holder_id TEXT NOT NULL,
          epistemic_state TEXT NOT NULL,
          source_holder TEXT,
          source_event_id TEXT,
          contradicts_canon INTEGER NOT NULL DEFAULT 0,
          learned_at_seq INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_knowledge_holder ON fact_knowledge(story_id, holder_id, fact_id);
        CREATE INDEX IF NOT EXISTS idx_knowledge_fact ON fact_knowledge(fact_id);

        -- World state snapshots / entities (ready for Step 1.3 plugin:world)
        CREATE TABLE IF NOT EXISTS world_entities (
          id TEXT PRIMARY KEY,
          story_id TEXT NOT NULL REFERENCES stories(id),
          branch_id TEXT NOT NULL REFERENCES branches(id),
          seq INTEGER NOT NULL,
          entity_kind TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          data_json TEXT NOT NULL,
          lifecycle TEXT NOT NULL DEFAULT 'active',
          updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_world_entities_lookup ON world_entities(story_id, branch_id, entity_kind, entity_id);

        -- Local server-only settings & secret vault
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value_json TEXT NOT NULL,
          is_secret INTEGER NOT NULL DEFAULT 0,
          updated_at INTEGER NOT NULL
        );

        -- Isolated branch-aware data boxes for future plugins (AD-1, AD-2)
        CREATE TABLE IF NOT EXISTS plugin_data (
          id TEXT PRIMARY KEY,
          plugin_id TEXT NOT NULL,
          story_id TEXT NOT NULL REFERENCES stories(id),
          branch_id TEXT NOT NULL REFERENCES branches(id),
          data_key TEXT NOT NULL,
          value_json TEXT NOT NULL,
          seq INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_plugin_data_lookup ON plugin_data(plugin_id, story_id, branch_id, data_key, seq);
      `);
    },
  },
  {
    // v2: время факта (Graphiti, docs/research/08 §2.3).
    // Ветки не дублируем: «перестал быть правдой» живёт в fact_invalidations (ветко-зависимо),
    // здесь только то, что неизменно для самого факта.
    version: 2,
    up(db) {
      db.exec(`
        ALTER TABLE facts ADD COLUMN valid_from_seq INTEGER;
        ALTER TABLE facts ADD COLUMN episode_event_id TEXT;
        UPDATE facts SET valid_from_seq = created_seq WHERE valid_from_seq IS NULL;
        CREATE INDEX IF NOT EXISTS idx_facts_valid_from ON facts(story_id, branch_id, valid_from_seq);
      `);
    },
  },
];

export function runMigrations(db: Database): number {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at INTEGER NOT NULL
    );
  `);

  const row = db.query<{ v: number | null }, []>('SELECT MAX(version) AS v FROM schema_migrations').get();
  let currentVersion = row?.v ?? 0;

  for (const migration of MIGRATIONS) {
    if (migration.version <= currentVersion) continue;
    db.exec('BEGIN IMMEDIATE');
    try {
      migration.up(db);
      db.query('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(
        migration.version,
        Date.now(),
      );
      db.exec('COMMIT');
      currentVersion = migration.version;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  return currentVersion;
}
