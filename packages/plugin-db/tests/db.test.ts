import { afterEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '../src/index';

const runtimes: EngineRuntime[] = [];
const tempDirs: string[] = [];

async function bootDb(path = ':memory:'): Promise<{ runtime: EngineRuntime; db: DbService }> {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);
  await runtime.register(createDbPlugin(), { dbPath: path });
  await runtime.start();
  const db = runtime.ctx.reflect.get('db', false) as DbService;
  return { runtime, db };
}

afterEach(async () => {
  while (runtimes.length > 0) {
    await runtimes.pop()!.stop();
  }
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('plugin:db — SQLite foundation, transactions, branches, AD-5 and AD-6', () => {
  test('mounts as a critical plugin and provides db service via Core', async () => {
    const { runtime, db } = await bootDb();

    expect(runtime.getPluginStatus('db')?.status).toBe('active');
    expect(runtime.getPluginStatus('db')?.manifest.critical).toBe(true);
    expect(db.getSchemaVersion()).toBeGreaterThanOrEqual(1);
  });

  test('withTransaction rolls back atomically on error and supports nested savepoints', async () => {
    const { db } = await bootDb();
    const story = db.createStory({ title: 'Портовый город' });
    const main = db.getMainBranch(story.id)!;

    // Outer rollback leaves zero partial events
    expect(() => {
      db.withTransaction(() => {
        db.appendEvent({
          storyId: story.id,
          branchId: main.id,
          kind: 'narrative',
          payload: { text: 'Должно откатиться' },
        });
        throw new Error('simulated crash mid-turn');
      });
    }).toThrow('simulated crash mid-turn');

    expect(db.listEvents(story.id, main.id)).toEqual([]);

    // Nested savepoint: inner error rolls back only inner work, outer commits cleanly
    db.withTransaction(() => {
      db.appendEvent({
        storyId: story.id,
        branchId: main.id,
        kind: 'narrative',
        payload: { text: 'Внешний шаг сохранён' },
      });

      try {
        db.withTransaction(() => {
          db.appendEvent({
            storyId: story.id,
            branchId: main.id,
            kind: 'narrative',
            payload: { text: 'Внутренний шаг откатится' },
          });
          throw new Error('inner savepoint fail');
        });
      } catch {
        // Handled inner failure
      }
    });

    const events = db.listEvents(story.id, main.id);
    expect(events.length).toBe(1);
    expect((events[0]?.payload as { text: string }).text).toBe('Внешний шаг сохранён');
  });

  test('supports branch trees without duplicating parent history and isolates sibling branches', async () => {
    const { db } = await bootDb();
    const story = db.createStory({ title: 'Ветвление' });
    const main = db.getMainBranch(story.id)!;

    const e1 = db.appendEvent({ storyId: story.id, branchId: main.id, kind: 'turn', payload: { text: 'Ход 1: вход в порт' } });
    const e2 = db.appendEvent({ storyId: story.id, branchId: main.id, kind: 'turn', payload: { text: 'Ход 2: разговор со стражником' } });

    // Fork at seq 2 before divergent Turn 3
    const alt = db.createBranch({
      storyId: story.id,
      name: 'Тайный ход',
      parentBranchId: main.id,
      forkSeq: e2.seq,
      pathHash: `${main.id}:${e1.seq}|${main.id}:${e2.seq}`,
    });

    // Main continues with Turn 3A; Alt continues with Turn 3B
    db.appendEvent({ storyId: story.id, branchId: main.id, kind: 'turn', payload: { text: 'Ход 3A: сдали ключ стражнику' } });
    db.appendEvent({ storyId: story.id, branchId: alt.id, kind: 'turn', payload: { text: 'Ход 3B: спрятали ключ под доской' } });

    const mainTexts = db.listEvents(story.id, main.id).map((e) => (e.payload as { text: string }).text);
    const altTexts = db.listEvents(story.id, alt.id).map((e) => (e.payload as { text: string }).text);

    expect(mainTexts).toEqual([
      'Ход 1: вход в порт',
      'Ход 2: разговор со стражником',
      'Ход 3A: сдали ключ стражнику',
    ]);
    expect(altTexts).toEqual([
      'Ход 1: вход в порт',
      'Ход 2: разговор со стражником',
      'Ход 3B: спрятали ключ под доской',
    ]);
  });

  test('AD-6 & Russian FTS5: pre-filters secrets BEFORE search and finds Russian inflections', async () => {
    const { db } = await bootDb();
    const story = db.createStory({ title: 'Тайны порта' });
    const main = db.getMainBranch(story.id)!;

    // Public fact (everyone sees)
    db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Медный ключ остался у стражника возле северных ворот',
      factType: 'world',
      trustLevel: 'canon',
      isPublic: true,
    });

    // Secret fact known ONLY by 'maria' and 'player', NEVER by 'veld'
    const secret = db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Мария спрятала зашифрованный ключ и не доверяет советнику Вельду',
      factType: 'character',
      trustLevel: 'witnessed',
      isPublic: false,
      knowledge: [
        { holderId: 'maria', epistemicState: 'knows', sourceHolder: 'self' },
        { holderId: 'player', epistemicState: 'knows', sourceHolder: 'maria' },
      ],
    });

    // 'veld' searches for "ключ" and "Вельда" (inflected!) -> MUST see only public fact, NEVER the secret!
    const veldHits = db.searchFacts({
      storyId: story.id,
      branchId: main.id,
      viewerId: 'veld',
      query: 'ключом стражнику',
    });
    expect(veldHits.length).toBe(1);
    expect(veldHits[0]?.id).not.toBe(secret.id);

    const veldSecretProbe = db.searchFacts({
      storyId: story.id,
      branchId: main.id,
      viewerId: 'veld',
      query: 'зашифрованный Вельду',
    });
    expect(veldSecretProbe).toEqual([]);

    // 'maria' searches with Russian inflection ("зашифрованным ключом") -> finds her secret!
    const mariaHits = db.searchFacts({
      storyId: story.id,
      branchId: main.id,
      viewerId: 'maria',
      query: 'зашифрованным ключом',
    });
    expect(mariaHits.some((f) => f.id === secret.id)).toBe(true);

    // Director mode explicitly sees everything
    const directorHits = db.searchFactsAsDirector({
      storyId: story.id,
      branchId: main.id,
      query: 'зашифрованным',
    });
    expect(directorHits.some((f) => f.id === secret.id)).toBe(true);
  });

  test('AD-5: invalidates facts per-branch without deleting or leaking into sibling branches', async () => {
    const { db } = await bootDb();
    const story = db.createStory({ title: 'История без стирания' });
    const main = db.getMainBranch(story.id)!;

    const e1 = db.appendEvent({ storyId: story.id, branchId: main.id, kind: 'turn', payload: { text: 'Ход 1' } });
    const fact = db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Таверна «Три короны» открыта и цела',
      factType: 'world',
      trustLevel: 'canon',
      isPublic: true,
    });

    // Fork alt branch BEFORE the fire happens on main
    const alt = db.createBranch({
      storyId: story.id,
      name: 'Пожара не было',
      parentBranchId: main.id,
      forkSeq: e1.seq,
      pathHash: `${main.id}:${e1.seq}`,
    });

    // On main (seq 2), tavern burns down -> invalidate ONLY on main
    const e2 = db.appendEvent({ storyId: story.id, branchId: main.id, kind: 'turn', payload: { text: 'Пожар!' } });
    db.invalidateFact(fact.id, { branchId: main.id, reason: 'Таверна сгорела', seq: e2.seq });

    // Active search on main no longer returns the burned tavern
    expect(
      db.searchFacts({ storyId: story.id, branchId: main.id, viewerId: 'player', query: 'таверна короны' }),
    ).toEqual([]);

    // History on main still preserves the record with lifecycle='invalidated' (AD-5)
    expect(db.getFactById(fact.id, main.id)?.lifecycle).toBe('invalidated');

    // Sibling branch alt (forked before the fire) STILL sees the tavern intact & active!
    expect(db.getFactById(fact.id, alt.id)?.lifecycle).toBe('active');
    const altHits = db.searchFacts({
      storyId: story.id,
      branchId: alt.id,
      viewerId: 'player',
      query: 'таверна короны',
    });
    expect(altHits.some((f) => f.id === fact.id)).toBe(true);
  });

  test('creates missing parent directories on disk and persists data across reopen', async () => {
    const base = mkdtempSync(join(tmpdir(), 'bestrp-db-'));
    tempDirs.push(base);
    const nestedDbPath = join(base, 'nested', 'dir', 'world.sqlite');

    const { runtime: r1, db: db1 } = await bootDb(nestedDbPath);
    const created = db1.createStory({ title: 'Сохранённый мир' });
    await r1.stop();
    runtimes.pop();

    const { db: db2 } = await bootDb(nestedDbPath);
    expect(db2.getStory(created.id)?.title).toBe('Сохранённый мир');
  });

  test('settings vault keeps secrets out of getPublicSettings()', async () => {
    const { db } = await bootDb();

    db.setSetting('writer.model', 'gpt-4.1', { isSecret: false });
    db.setSetting('provider.apiKey', 'sk-super-secret-123', { isSecret: true });

    expect(db.getSetting('provider.apiKey')).toBe('sk-super-secret-123');
    const pub = db.getPublicSettings();
    expect(pub['writer.model']).toBe('gpt-4.1');
    expect(pub['provider.apiKey']).toBeUndefined();
  });

  test('plugin_data isolates boxes by pluginId and respects branch inheritance', async () => {
    const { db } = await bootDb();
    const story = db.createStory({ title: 'Данные модов' });
    const main = db.getMainBranch(story.id)!;

    db.setPluginData({ pluginId: 'combat', storyId: story.id, branchId: main.id, key: 'hp', value: { hp: 20 } });
    db.setPluginData({ pluginId: 'economy', storyId: story.id, branchId: main.id, key: 'hp', value: { gold: 99 } });

    const alt = db.createBranch({
      storyId: story.id,
      name: 'Ранение',
      parentBranchId: main.id,
      forkSeq: 1,
      pathHash: `${main.id}:1`,
    });

    // Alt inherits hp=20 from main, then overrides locally to hp=7 without mutating main!
    expect(db.getPluginData('combat', story.id, alt.id, 'hp')).toEqual({ hp: 20 });
    db.setPluginData({ pluginId: 'combat', storyId: story.id, branchId: alt.id, key: 'hp', value: { hp: 7 } });

    expect(db.getPluginData('combat', story.id, alt.id, 'hp')).toEqual({ hp: 7 });
    expect(db.getPluginData('combat', story.id, main.id, 'hp')).toEqual({ hp: 20 });
    // Economy plugin cannot collide with combat's key
    expect(db.getPluginData('economy', story.id, main.id, 'hp')).toEqual({ gold: 99 });
  });
});
