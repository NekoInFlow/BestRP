import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '../src/index';

const runtimes: EngineRuntime[] = [];

async function bootDb(): Promise<{ runtime: EngineRuntime; db: DbService }> {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);
  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.start();
  const db = runtime.ctx.reflect.get('db', false) as DbService;
  return { runtime, db };
}

afterEach(async () => {
  while (runtimes.length > 0) {
    await runtimes.pop()!.stop();
  }
});

describe('plugin:db — время факта (docs/research/08 §2.3, Graphiti)', () => {
  test('по умолчанию факт становится правдой на ходе создания, происхождение сохраняется', async () => {
    const { db } = await bootDb();
    const story = db.createStory({ title: 'Порт' });
    const main = db.getMainBranch(story.id)!;

    const event = db.appendEvent({
      storyId: story.id,
      branchId: main.id,
      kind: 'narrative',
      payload: { text: 'Мария приехала' },
    });

    const fact = db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Мария живёт в порту',
      factType: 'character',
      trustLevel: 'witnessed',
      isPublic: true,
      episodeEventId: event.id,
    });

    expect(fact.validFromSeq).toBe(fact.createdSeq);
    expect(fact.episodeEventId).toBe(event.id);
    expect(fact.invalidatedAtSeq).toBeNull();
  });

  test('закрытый факт виден «тогда» и не виден «сейчас»', async () => {
    const { db } = await bootDb();
    const story = db.createStory({ title: 'Порт' });
    const main = db.getMainBranch(story.id)!;

    const fact = db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Мария жива',
      factType: 'character',
      trustLevel: 'canon',
      isPublic: true,
    });

    for (let i = 0; i < 10; i++) {
      db.appendEvent({
        storyId: story.id,
        branchId: main.id,
        kind: 'narrative',
        payload: { text: `ход ${i + 1}` },
      });
    }

    // На ходе 10 Мария погибает — факт закрывается, но не удаляется.
    db.invalidateFact(fact.id, { branchId: main.id, seq: 10, reason: 'Мария погибла у ворот' });

    const atFive = db.factsValidAt({ storyId: story.id, branchId: main.id, seq: 5 });
    expect(atFive.map((f) => f.id)).toContain(fact.id);

    const atTwelve = db.factsValidAt({ storyId: story.id, branchId: main.id, seq: 12 });
    expect(atTwelve.map((f) => f.id)).not.toContain(fact.id);

    // Из «сейчас» факт тоже исчезает, но остаётся доступен по id.
    expect(db.listActiveFacts(story.id, main.id).map((f) => f.id)).not.toContain(fact.id);
    expect(db.getFactById(fact.id)!.content).toBe('Мария жива');
  });

  test('факт с отложенным началом не считается правдой раньше срока', async () => {
    const { db } = await bootDb();
    const story = db.createStory({ title: 'Порт' });
    const main = db.getMainBranch(story.id)!;

    const fact = db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Мост будет открыт',
      factType: 'world',
      trustLevel: 'canon',
      isPublic: true,
      validFromSeq: 8,
    });

    const atThree = db.factsValidAt({ storyId: story.id, branchId: main.id, seq: 3 });
    expect(atThree.map((f) => f.id)).not.toContain(fact.id);

    const atNine = db.factsValidAt({ storyId: story.id, branchId: main.id, seq: 9 });
    expect(atNine.map((f) => f.id)).toContain(fact.id);
  });

  test('закрытие факта в одной ветке не закрывает его в соседней (AD-5)', async () => {
    const { db } = await bootDb();
    const story = db.createStory({ title: 'Порт' });
    const main = db.getMainBranch(story.id)!;

    for (let i = 0; i < 4; i++) {
      db.appendEvent({ storyId: story.id, branchId: main.id, kind: 'narrative', payload: { text: `ход ${i + 1}` } });
    }

    const fact = db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Мария жива',
      factType: 'character',
      trustLevel: 'canon',
      isPublic: true,
    });

    const branchB = db.createBranch({
      storyId: story.id,
      name: 'Ветка Б',
      parentBranchId: main.id,
      forkSeq: 4,
      pathHash: 'hash-b',
    });

    db.invalidateFact(fact.id, { branchId: branchB.id, seq: 4, reason: 'в этой ветке всё иначе' });

    const inMain = db.factsValidAt({ storyId: story.id, branchId: main.id, seq: 6 });
    expect(inMain.map((f) => f.id)).toContain(fact.id);

    const inB = db.factsValidAt({ storyId: story.id, branchId: branchB.id, seq: 6 });
    expect(inB.map((f) => f.id)).not.toContain(fact.id);
  });
});
