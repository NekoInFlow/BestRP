import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import { createLorebookPlugin, type LorebookService } from '../src/index';

const runtimes: EngineRuntime[] = [];

async function bootLorebook() {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);
  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.register(createLorebookPlugin());
  await runtime.start();
  const db = runtime.ctx.reflect.get('db', false) as DbService;
  const lorebook = runtime.ctx.reflect.get('lorebook', false) as LorebookService;
  const story = db.createStory({ title: 'Портовый город' });
  const main = db.getMainBranch(story.id)!;
  return { db, lorebook, story, main };
}

afterEach(async () => {
  while (runtimes.length > 0) {
    await runtimes.pop()!.stop();
  }
});

describe('plugin:lorebook — Russian stemming, bounded recursion, before/after & AD-6 viewerFilter (file 18 [О])', () => {
  test('triggers Russian inflected keys, recurses up to depth limit, separates before/after, and enforces AD-6 viewerFilter', async () => {
    const { lorebook, story, main } = await bootLorebook();

    lorebook.upsertEntry(story.id, main.id, {
      id: 'const-port',
      title: 'Основы порта',
      keys: [],
      content: 'Портовый город окружён скалами и маяком.',
      position: 'before',
      constant: true,
      order: 100,
    });

    lorebook.upsertEntry(story.id, main.id, {
      id: 'tavern',
      title: 'Таверна',
      keys: ['таверна'],
      content: 'В таверне «Три короны» хозяйничает Мария.',
      position: 'after',
      order: 90,
    });

    // Triggered recursively by "Мария" inside 'tavern' content!
    lorebook.upsertEntry(story.id, main.id, {
      id: 'maria',
      title: 'Мария',
      keys: ['мария'],
      content: 'Мария хранит старый погреб под залом.',
      position: 'after',
      order: 80,
    });

    // Secret lore entry visible ONLY to 'maria', NEVER to 'veld' (AD-6!)
    lorebook.upsertEntry(story.id, main.id, {
      id: 'maria-secret',
      title: 'Тайный погреб',
      keys: ['погреб'],
      content: 'В погребе спрятан контрабандный лаз к морю.',
      position: 'after',
      order: 70,
      viewerFilter: ['maria'],
    });

    // Secondary key guard: only fires if BOTH "вельд" AND "бумага" appear
    lorebook.upsertEntry(story.id, main.id, {
      id: 'veld-papers',
      title: 'Указ Вельда',
      keys: ['вельд'],
      secondaryKeys: ['указ'],
      secondaryLogic: 'and_any',
      content: 'Советник подписал тайный указ о закрытии гавани.',
      position: 'after',
      order: 60,
    });

    // Evaluate for 'veld' with Russian inflection "таверне" (matches key "таверна"!)
    const veldRes = lorebook.evaluate({
      storyId: story.id,
      branchId: main.id,
      viewerId: 'veld',
      scanText: 'Мы встретились в таверне и упомянули Вельда.',
      maxRecursionDepth: 3,
      tokenBudget: 1000,
    });

    expect(veldRes.before.map((e) => e.id)).toEqual(['const-port']);
    // 'tavern' -> recurses to 'maria', but 'maria-secret' MUST BE BLOCKED for veld, and 'veld-papers' lacks secondary key 'указ'!
    expect(veldRes.after.map((e) => e.id)).toEqual(['tavern', 'maria']);

    // Evaluate for 'maria' -> 'maria-secret' activates cleanly via 2nd recursion hop!
    const mariaRes = lorebook.evaluate({
      storyId: story.id,
      branchId: main.id,
      viewerId: 'maria',
      scanText: 'В таверне тихо.',
      maxRecursionDepth: 3,
      tokenBudget: 1000,
    });
    expect(mariaRes.after.map((e) => e.id)).toEqual(['tavern', 'maria', 'maria-secret']);
  });
});

describe('Закон мира — постоянная запись лорбука (09-PLAN 2.5)', () => {
  test('закон без ключей попадает в промпт всегда, даже когда о нём не говорят', async () => {
    const { lorebook, story, main } = await bootLorebook();

    lorebook.upsertEntry(story.id, main.id, {
      id: 'law-no-magic',
      title: 'Закон мира',
      keys: [],
      content: 'В этом мире магии нет и не было.',
      position: 'before',
      constant: true,
      kind: 'law',
      order: 200,
    });

    lorebook.upsertEntry(story.id, main.id, {
      id: 'tavern-only',
      title: 'Таверна',
      keys: ['таверна'],
      content: 'В таверне пахнет хлебом.',
      position: 'after',
      order: 90,
    });

    const res = lorebook.evaluate({
      storyId: story.id,
      branchId: main.id,
      viewerId: 'hero',
      scanText: 'Я иду по пустой дороге и молчу.',
      maxRecursionDepth: 3,
      tokenBudget: 1000,
    });

    expect(res.before.map((e) => e.id)).toContain('law-no-magic');
    expect(res.before.find((e) => e.id === 'law-no-magic')?.kind).toBe('law');
    // Обычная запись без совпадения по ключам не появляется
    expect(res.after.map((e) => e.id)).not.toContain('tavern-only');
  });
});
