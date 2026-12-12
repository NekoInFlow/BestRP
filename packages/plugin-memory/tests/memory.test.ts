import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import { createBranchesPlugin, type BranchService } from '@bestrp/plugin-branches';
import {
  createMemoryPlugin,
  parseCheckpointSections,
  renderCheckpointSections,
  validateDetailedSummary,
  type MemoryService,
} from '../src/index';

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

describe('Память: готовые пределы Pyre (docs/research/07 §6) — 5 в промпт, 60 на диске', () => {
  test('на диске остаётся не больше 60 чекпойнтов, старые вытесняются', async () => {
    const { db, branches, story, main } = await bootMemory();

    for (let i = 1; i <= 65; i++) {
      db.appendEvent({ storyId: story.id, branchId: main.id, kind: 'narrative', payload: { text: `ход ${i}` } });
      branches.saveCheckpoint(story.id, main.id, `сводка ${i}`);
    }

    const kept = branches.listValidCheckpoints(story.id, main.id);
    expect(kept.length).toBe(60);
    expect(kept[kept.length - 1]!.summary).toBe('сводка 65');
    expect(kept.some((c) => c.summary === 'сводка 5')).toBe(false);
  });

  test('в промпт уходит не больше 5 чекпойнтов, самый свежий — целиком', async () => {
    const { db, branches, memory, story, main } = await bootMemory();

    const longNewest = 'с'.repeat(20_000);
    for (let i = 1; i <= 7; i++) {
      db.appendEvent({ storyId: story.id, branchId: main.id, kind: 'narrative', payload: { text: `ход ${i}` } });
      branches.saveCheckpoint(story.id, main.id, i === 7 ? longNewest : `сводка ${i}`);
    }

    const recall = memory.recallForTurn({
      storyId: story.id,
      branchId: main.id,
      viewerId: 'player',
      query: '',
    });

    expect(recall.checkpoints.length).toBe(1);
    expect(recall.checkpoints[0]!.summary.length).toBe(20_000);
  });

  test('старые чекпойнты добираются, пока влезают в бюджет 9000 символов', async () => {
    const { db, branches, memory, story, main } = await bootMemory();

    for (let i = 1; i <= 6; i++) {
      db.appendEvent({ storyId: story.id, branchId: main.id, kind: 'narrative', payload: { text: `ход ${i}` } });
      branches.saveCheckpoint(story.id, main.id, `с${i}:` + 'я'.repeat(1_495));
    }

    const recall = memory.recallForTurn({
      storyId: story.id,
      branchId: main.id,
      viewerId: 'player',
      query: '',
    });

    expect(recall.checkpoints.length).toBe(5);
    const total = recall.checkpoints.reduce((sum, c) => sum + c.summary.length, 0);
    expect(total).toBeLessThanOrEqual(9_000);
    expect(recall.checkpoints[recall.checkpoints.length - 1]!.summary.startsWith('с6:')).toBe(true);
  });
});


describe('Сводка из восьми секций (NextTavern, корпус 09 §8.2)', () => {
  const fullSections = {
    scene: 'Ночной порт, дождь',
    characters: 'Мария, стражник Гром',
    events: 'Мария принесла письмо',
    relationships: 'Гром начал доверять Марии',
    revealed: 'Письмо адресовано мэру',
    threads: 'Кто отправил письмо — неизвестно',
    playerDirection: 'Герой хочет найти отправителя',
    currentMoment: 'Мария ждёт ответа у причала',
  };

  test('все восемь секций принимаются, отсутствие одной — нет', () => {
    expect(validateDetailedSummary(fullSections, 400).ok).toBe(true);

    const broken = { ...fullSections, threads: '   ' };
    const result = validateDetailedSummary(broken, 400);
    expect(result.ok).toBe(false);
    expect(result.missing).toEqual(['threads']);
  });

  test('слишком короткая сводка отвергается порогом 5%', () => {
    const tiny = {
      scene: 'порт',
      characters: 'двое',
      events: 'письмо',
      relationships: 'нет',
      revealed: 'мало',
      threads: 'есть',
      playerDirection: 'идти',
      currentMoment: 'ждёт',
    };
    expect(validateDetailedSummary(tiny, 4_000).ok).toBe(false);
  });

  test('разбор нумерованного ответа модели и рендер обратно', () => {
    const modelText = [
      '1. Сцена и обстановка: ночной порт',
      '2. Присутствующие персонажи: Мария и Гром',
      '3. Ключевые события: принесли письмо',
      '4. Динамика отношений: доверие растёт',
      '5. Раскрытая информация: письмо мэру',
      '6. Открытые нити: кто отправитель',
      '7. Направление игрока: найти отправителя',
      '8. Текущий момент: ждут ответа',
    ].join('\n');

    const parsed = parseCheckpointSections(modelText);
    expect(parsed.scene).toBe('ночной порт');
    expect(parsed.currentMoment).toBe('ждут ответа');

    const rendered = renderCheckpointSections(parsed as typeof fullSections);
    expect(rendered).toContain('1. Сцена и обстановка:');
    expect(rendered).toContain('8. Текущий момент:');
    expect(rendered.split('\n').length).toBe(8);
  });

  test('неполная сводка не коммитится, старые чекпойнты остаются', async () => {
    const { db, branches, memory, story, main } = await bootMemory();

    for (let i = 1; i <= 6; i++) {
      db.appendEvent({ storyId: story.id, branchId: main.id, kind: 'narrative', payload: { text: `ход ${i}` } });
    }

    const first = await memory.maybeCreateCheckpoint({
      storyId: story.id,
      branchId: main.id,
      everyNTurns: 6,
      summarize: () => ({ sections: fullSections }),
    });
    expect(first).not.toBeNull();
    expect(first!.sections?.scene).toContain('порт');

    // Ещё шесть ходов, но модель вернула сводку без секции «Открытые нити»
    for (let i = 7; i <= 12; i++) {
      db.appendEvent({ storyId: story.id, branchId: main.id, kind: 'narrative', payload: { text: `ход ${i}` } });
    }

    const second = await memory.maybeCreateCheckpoint({
      storyId: story.id,
      branchId: main.id,
      everyNTurns: 6,
      summarize: () => ({ sections: { ...fullSections, threads: '' } }),
    });

    expect(second).toBeNull();
    expect(branches.listValidCheckpoints(story.id, main.id).length).toBe(1);
  });
});
