import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import { createBranchesPlugin, type BranchService } from '@bestrp/plugin-branches';
import { createMemoryPlugin, type MemoryService } from '../src/index';

const runtimes: EngineRuntime[] = [];

async function bootMemory() {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);
  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.register(createBranchesPlugin());
  await runtime.register(createMemoryPlugin());
  await runtime.start();

  const db = runtime.ctx.reflect.get('db', false) as DbService;
  const branches = runtime.ctx.reflect.get('branches', false) as BranchService;
  const memory = runtime.ctx.reflect.get('memory', false) as MemoryService;

  const story = db.createStory({ title: 'Память и тайны' });
  const main = db.getMainBranch(story.id)!;
  branches.setActiveBranch(story.id, main.id);
  return { db, branches, memory, story, main };
}

afterEach(async () => {
  while (runtimes.length > 0) {
    await runtimes.pop()!.stop();
  }
});

describe('Test #3 (file 07 §4 + file 28 Umwelt [О]): Epistemic Isolation & 5 Knowledge States', () => {
  test('3 NPCs in different places, secret told to 1, then group meeting -> other 2 NPCs NEVER see the secret', async () => {
    const { db, memory, story, main } = await bootMemory();

    // Public fact everyone knows
    db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Корабль «Северный ветер» прибыл в гавань на закате',
      factType: 'world',
      trustLevel: 'canon',
      isPublic: true,
    });

    // Secret fact told ONLY to Maria (Guard and Veld were in other locations)
    const secretFact = db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Капитан спрятал золотой перстень в трюме корабля «Северный ветер»',
      factType: 'event',
      trustLevel: 'witnessed',
      isPublic: false,
    });
    memory.recordKnowledge({
      storyId: story.id,
      branchId: main.id,
      factId: secretFact.id,
      holderId: 'maria',
      state: 'hides',
      sourceHolder: 'player',
    });

    // Guard holds a FALSE BELIEF (Umwelt Principle #3: preserved alongside canon without auto-correcting!)
    const falseBeliefFact = db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Золотой перстень утонул во время шторма на корабле',
      factType: 'character',
      trustLevel: 'belief',
      isPublic: false,
    });
    memory.recordKnowledge({
      storyId: story.id,
      branchId: main.id,
      factId: falseBeliefFact.id,
      holderId: 'guard',
      state: 'false_belief',
      sourceHolder: 'rumor',
      contradictsCanon: true,
    });

    // Veld only SUSPECTS something about the ship
    const suspicionFact = db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'На корабле «Северный ветер» есть незадекларированный груз',
      factType: 'character',
      trustLevel: 'rumor',
      isPublic: false,
    });
    memory.recordKnowledge({
      storyId: story.id,
      branchId: main.id,
      factId: suspicionFact.id,
      holderId: 'veld',
      state: 'suspects',
      sourceHolder: 'informant',
    });

    // Umwelt holds() API check
    expect(memory.holds(story.id, main.id, 'maria', secretFact.id).holds).toBe(true);
    expect(memory.holds(story.id, main.id, 'maria', secretFact.id).state).toBe('hides');
    expect(memory.holds(story.id, main.id, 'guard', secretFact.id).holds).toBe(false);
    expect(memory.holds(story.id, main.id, 'veld', secretFact.id).holds).toBe(false);

    // Group meeting: query "перстень корабль" from EACH of the 3 NPCs' perspectives!
    const mariaMem = memory.buildPerspectiveMemory({
      storyId: story.id,
      branchId: main.id,
      viewerId: 'maria',
      query: 'перстень корабль',
    });
    const guardMem = memory.buildPerspectiveMemory({
      storyId: story.id,
      branchId: main.id,
      viewerId: 'guard',
      query: 'перстень корабль',
    });
    const veldMem = memory.buildPerspectiveMemory({
      storyId: story.id,
      branchId: main.id,
      viewerId: 'veld',
      query: 'перстень корабль',
    });

    // Maria knows (and hides) the true secret; Guard & Veld NEVER see Maria's secret!
    expect(mariaMem.promptLines.some((l) => l.includes('золотой перстень в трюме') && l.includes('[СКРЫВАЕТ]'))).toBe(true);
    expect(guardMem.promptLines.some((l) => l.includes('в трюме'))).toBe(false);
    expect(veldMem.promptLines.some((l) => l.includes('в трюме'))).toBe(false);

    // Guard sees his own false belief tagged explicitly; Veld sees his suspicion tagged explicitly!
    expect(guardMem.promptLines.some((l) => l.includes('[ОШИБОЧНО ВЕРИТ]') && l.includes('утонул'))).toBe(true);
    expect(veldMem.promptLines.some((l) => l.includes('[ПОДОЗРЕВАЕТ]') && l.includes('незадекларированный'))).toBe(true);
  });
});

describe('Test #2 (file 07 §4 + file 17 Pyre [О]): Long Memory, Auto-Checkpoints & Delayed Callbacks', () => {
  test('creates periodic branch-safe checkpoints and recalls an early fact 15 turns later', async () => {
    const { db, memory, story, main } = await bootMemory();

    // Early Turn 1 fact (delayed callback test)
    db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Старый кузнец подарил герою серебряную брошь с клеймом ворона',
      factType: 'event',
      trustLevel: 'canon',
      isPublic: true,
    });

    // Simulate 15 turns with automatic checkpoints every 5 turns
    for (let i = 1; i <= 15; i++) {
      db.appendEvent({
        storyId: story.id,
        branchId: main.id,
        kind: 'narrative',
        payload: { role: 'user', text: `Ход ${i}: прогулка по городу` },
      });
      await memory.maybeCreateCheckpoint({
        storyId: story.id,
        branchId: main.id,
        everyNTurns: 5,
        summarize: (recentTexts) => `Сводка до хода ${i} (${recentTexts.length} реплик)`,
      });
    }

    const recalled = memory.recallForTurn({
      storyId: story.id,
      branchId: main.id,
      viewerId: 'hero',
      query: 'серебряной брошью ворона',
    });

    // 3 checkpoints created (turns 5, 10, 15) and early callback fact recalled cleanly with Russian inflection!
    expect(recalled.checkpoints.length).toBe(3);
    expect(recalled.checkpoints.at(-1)?.summary).toContain('Сводка до хода 15');
    expect(recalled.factLines.some((l) => l.includes('серебряную брошь'))).toBe(true);
  });
});
