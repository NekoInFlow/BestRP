import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import { createLorebookPlugin } from '@bestrp/plugin-lorebook';
import { createCardsPlugin, formatSheetForPrompt, type CardsService } from '../src/index';

const runtimes: EngineRuntime[] = [];

async function bootCards() {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);
  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.register(createLorebookPlugin());
  await runtime.register(createCardsPlugin());
  await runtime.start();

  const db = runtime.ctx.reflect.get('db', false) as DbService;
  const cards = runtime.ctx.reflect.get('cards', false) as CardsService;
  const story = db.createStory({ title: 'Порт' });
  const main = db.getMainBranch(story.id)!;
  return { db, cards, story, main };
}

afterEach(async () => {
  while (runtimes.length > 0) await runtimes.pop()!.stop();
});

describe('Карточка жителя (09-PLAN 3.1)', () => {
  test('сохраняется блоками и читается обратно', async () => {
    const { cards, story, main } = await bootCards();

    const saved = cards.saveSheet(story.id, main.id, {
      actorId: 'maria',
      name: 'Мария',
      appearance: 'Высокая, тёмный фартук, седая прядь.',
      character: 'Считает всё: слова, деньги, долги.',
      speechTags: ['коротко', 'без любезностей', 'с иронией'],
      speechExamples: ['Не стой на ветру.', 'За ночь всякое бывает.'],
      goal: 'Не отдать ключ Вельду',
      fear: 'Что сын вернётся в порт',
      secret: 'Прячет списки взяток за бочкой',
    });

    expect(saved.speechTags).toHaveLength(3);
    const list = cards.listSheets(story.id, main.id);
    expect(list).toHaveLength(1);
    expect(list[0]!.goal).toBe('Не отдать ключ Вельду');
    expect(list[0]!.secret).toContain('бочкой');
  });

  test('в промпт идут манера, цель, страх и примеры — но не тайна', async () => {
    const { cards, story, main } = await bootCards();
    cards.saveSheet(story.id, main.id, {
      actorId: 'veld',
      name: 'Советник Вельд',
      appearance: 'Сукно, кольца, усталые глаза.',
      character: 'Расчётливый.',
      speechTags: ['напористо', 'сухо'],
      speechExamples: ['Гавань закрыта до утра.'],
      goal: 'Перехватить ключ',
      fear: 'Что губернатор узнает о доле',
      secret: 'Берёт половину пошлины себе',
    });

    const lines = cards.sheetPromptLines(story.id, main.id, ['veld']);
    const text = lines.join('\n');

    expect(text).toContain('манера речи: напористо, сухо');
    expect(text).toContain('цель в сцене: Перехватить ключ');
    expect(text).toContain('боится: Что губернатор узнает о доле');
    expect(text).toContain('Гавань закрыта до утра');
    // Тайна, внешность и характер в промпт не идут
    expect(text).not.toContain('половину пошлины');
    expect(text).not.toContain('Сукно');
    expect(text).not.toContain('Расчётливый');
  });

  test('лишние теги и длинные строки подрезаются', async () => {
    const { cards, story, main } = await bootCards();
    const saved = cards.saveSheet(story.id, main.id, {
      actorId: 'guard',
      name: 'Стражник',
      appearance: 'x'.repeat(1000),
      character: '',
      speechTags: ['раз', 'два', 'три', 'четыре', 'пять'],
      speechExamples: ['a', 'b', 'c', 'd'],
      goal: '',
      fear: '',
      secret: '',
    });

    expect(saved.speechTags).toEqual(['раз', 'два', 'три']);
    expect(saved.speechExamples).toEqual(['a', 'b', 'c']);
    expect(saved.appearance.length).toBeLessThanOrEqual(600);
  });

  test('карточки не перетекают в соседнюю ветку', async () => {
    const { db, cards, story, main } = await bootCards();
    const fork = db.createBranch({
      storyId: story.id,
      name: 'Ветка',
      parentBranchId: main.id,
      forkSeq: 0,
      pathHash: 'x',
    } as any);

    cards.saveSheet(story.id, main.id, {
      actorId: 'maria',
      name: 'Мария',
      appearance: '',
      character: '',
      speechTags: ['коротко'],
      speechExamples: [],
      goal: '',
      fear: '',
      secret: '',
    });

    expect(cards.listSheets(story.id, main.id)).toHaveLength(1);
    expect(cards.listSheets(story.id, fork.id)).toHaveLength(0);
  });

  test('пустая карточка не ломает строки промпта', () => {
    const lines = formatSheetForPrompt({
      actorId: 'nobody',
      name: 'Никто',
      appearance: '',
      character: '',
      speechTags: [],
      speechExamples: [],
      goal: '',
      fear: '',
      secret: 'тайна',
      updatedAt: 0,
    });
    expect(lines).toEqual([]);
  });
});
