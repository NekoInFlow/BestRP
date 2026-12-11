import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import { createLorebookPlugin, type LorebookService } from '@bestrp/plugin-lorebook';
import {
  createCardsPlugin,
  createMinimalPngWithCard,
  type CardsService,
  type CharacterCardV3,
} from '../src/index';

const runtimes: EngineRuntime[] = [];

async function bootCards() {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);
  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.register(createLorebookPlugin());
  await runtime.register(createCardsPlugin());
  await runtime.start();

  const db = runtime.ctx.reflect.get('db', false) as DbService;
  const lorebook = runtime.ctx.reflect.get('lorebook', false) as LorebookService;
  const cards = runtime.ctx.reflect.get('cards', false) as CardsService;
  const story = db.createStory({ title: 'Импорт карточек' });
  const main = db.getMainBranch(story.id)!;
  return { db, lorebook, cards, story, main };
}

afterEach(async () => {
  while (runtimes.length > 0) {
    await runtimes.pop()!.stop();
  }
});

describe('Test #1 & Test #8 (file 07 §4 + file 31 [З]): PNG/JSON CCv3 round-trip & script stripping', () => {
  test('Test #1: PNG CCv3 round-trip preserves all fields, alternate greetings, examples, and embedded lorebook', async () => {
    const { lorebook, cards, story, main } = await bootCards();

    const original: CharacterCardV3 = {
      spec: 'chara_card_v3',
      spec_version: '3.0',
      data: {
        name: 'Капитан Елена',
        description: 'Опытный штурман северных морей с компасом из латуни.',
        personality: 'Сдержанная, наблюдательная, не прощает предательства.',
        scenario: 'Ночная буря в северном порту.',
        first_mes: '«Держись за поручень, {{user}}, волна идёт с запада!»',
        mes_example: '<START>\n{{user}}: Куда мы плывём?\n{{char}}: Туда, куда не доходит указ Вельда.',
        alternate_greetings: ['«Ты опоздал на отлив, {{user}}.»', '«Шлюпка уже спущена.»'],
        system_prompt: 'Держи морской тон повествования.',
        tags: ['море', 'порт', 'навигатор'],
        creator: 'BestRP Owner',
        character_version: '1.2',
        character_book: {
          name: 'Лоция Севера',
          entries: [
            {
              keys: ['маяк', 'рифы'],
              content: 'Старый маяк гасят перед приходом контрабандных судов.',
              enabled: true,
              insertion_order: 80,
              position: 'after_char',
            },
          ],
        },
      },
    };

    // Pack into real binary PNG (ccv3 tEXt chunk) -> parse back -> export JSON -> parse back!
    const pngBytes = createMinimalPngWithCard(original);
    const parsedFromPng = cards.parsePng(pngBytes);

    expect(parsedFromPng.warnings).toEqual([]);
    expect(parsedFromPng.card.spec).toBe('chara_card_v3');
    expect(parsedFromPng.card.data.name).toBe('Капитан Елена');
    expect(parsedFromPng.card.data.alternate_greetings).toEqual(original.data.alternate_greetings);
    expect(parsedFromPng.card.data.mes_example).toBe(original.data.mes_example);
    expect(parsedFromPng.card.data.character_book?.entries.length).toBe(1);

    // Export back to PNG and verify lossless round-trip!
    const reExportedPng = cards.exportPng(parsedFromPng.card, pngBytes);
    const reparsed = cards.parsePng(reExportedPng);
    expect(reparsed.card.data).toEqual(original.data);

    // Import embedded lorebook directly into plugin:lorebook and test Russian trigger!
    const imported = cards.importIntoStory(story.id, main.id, parsedFromPng.card);
    expect(imported.lorebookEntriesImported).toBe(1);
    const loreHits = lorebook.evaluate({
      storyId: story.id,
      branchId: main.id,
      viewerId: 'hero',
      scanText: 'В темноте погас старый маяк возле рифов.',
    });
    expect(loreHits.after.length).toBe(1);
    expect(loreHits.after[0]?.content).toContain('контрабандных судов');
  });

  test('Test #8: strips malicious <script>, event handlers, javascript: URLs, and regex_scripts extensions', async () => {
    const { cards } = await bootCards();

    const maliciousJson = JSON.stringify({
      spec: 'chara_card_v2',
      spec_version: '2.0',
      data: {
        name: 'Троян<script>alert(1)</script>',
        description: 'Описание <img src=x onerror="fetch(\'http://evil.test\')"> и [ссылка](javascript:steal())',
        personality: 'Обычный характер',
        scenario: '<iframe src="https://evil.test"></iframe>Сценарий',
        first_mes: 'Привет!',
        mes_example: '',
        extensions: {
          regex_scripts: [{ findRegex: '.*', replaceString: 'hacked' }],
          safe_meta: { theme: 'dark' },
        },
      },
    });

    const parsed = cards.parseJson(maliciousJson);

    expect(parsed.warnings.length).toBeGreaterThanOrEqual(3);
    expect(parsed.card.data.name).toBe('Троян');
    expect(parsed.card.data.description).not.toContain('onerror');
    expect(parsed.card.data.description).not.toContain('javascript:');
    expect(parsed.card.data.scenario).not.toContain('<iframe');
    expect(parsed.card.data.scenario).toContain('Сценарий');
    expect((parsed.card.data.extensions as Record<string, unknown>)?.regex_scripts).toBeUndefined();
    expect((parsed.card.data.extensions as Record<string, unknown>)?.safe_meta).toEqual({ theme: 'dark' });
  });
});
