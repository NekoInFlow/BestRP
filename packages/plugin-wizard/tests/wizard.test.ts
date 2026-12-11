import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import { createWorldPlugin, type WorldService } from '@bestrp/plugin-world';
import { createBranchesPlugin } from '@bestrp/plugin-branches';
import { createLorebookPlugin, type LorebookService } from '@bestrp/plugin-lorebook';
import { createModelsPlugin, type ModelService } from '@bestrp/plugin-models';
import { createWizardPlugin, type WizardService } from '../src/index';

const runtimes: EngineRuntime[] = [];

async function bootWizard(fetchImpl?: typeof fetch) {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);
  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.register(createWorldPlugin());
  await runtime.register(createBranchesPlugin());
  await runtime.register(createLorebookPlugin());
  await runtime.register(createModelsPlugin({ fetchImpl }));
  await runtime.register(createWizardPlugin());
  await runtime.start();

  return {
    runtime,
    db: runtime.ctx.reflect.get('db', false) as DbService,
    world: runtime.ctx.reflect.get('world', false) as WorldService,
    lorebook: runtime.ctx.reflect.get('lorebook', false) as LorebookService,
    models: runtime.ctx.reflect.get('models', false) as ModelService,
    wizard: runtime.ctx.reflect.get('wizard', false) as WizardService,
  };
}

afterEach(async () => {
  while (runtimes.length > 0) {
    await runtimes.pop()!.stop();
  }
});

describe('plugin:wizard — AI World Wizard (presets, validated AI generation, extensible hooks)', () => {
  test('provides 3 built-in Russian presets and commits a full playable world with lorebook & AD-6 secrets', async () => {
    const { runtime, db, world, lorebook, wizard } = await bootWizard();
    const presets = wizard.listPresets();
    expect(presets.length).toBe(3);

    // Verify plugin extensibility hook `wizard:before_commit` can enrich generated worlds!
    let hookSawTitle = '';
    runtime.bus.tap<any>('wizard:before_commit', {
      owner: 'test-ext',
      handler: (bp) => {
        hookSawTitle = bp.title;
        return {
          ...bp,
          loreEntries: [
            ...bp.loreEntries,
            {
              id: 'ext-lore',
              title: 'Расширение плагина',
              keys: ['горизонт'],
              content: 'Добавлено сторонним плагином через wizard:before_commit.',
              position: 'after',
              order: 50,
            },
          ],
        };
      },
    });

    const created = await wizard.createFromPreset({
      presetId: 'orbital-station',
      customTitle: 'Станция «Горизонт-7»: Тест',
      heroName: 'Инженер Артём',
    });

    expect(hookSawTitle).toBe('Станция «Горизонт-7»: Тест');
    expect(db.getStory(created.storyId)?.title).toBe('Станция «Горизонт-7»: Тест');

    const st = world.getWorldState(created.storyId, created.branchId);
    expect(st.actors.hero?.name).toBe('Инженер Артём');
    expect(Object.keys(st.locations).length).toBeGreaterThanOrEqual(4);

    // Lorebook populated (including the entry injected by our hook!)
    const loreEntries = lorebook.listEntries(created.storyId, created.branchId);
    expect(loreEntries.length).toBeGreaterThanOrEqual(4);
    expect(loreEntries.some((e) => e.id === 'ext-lore')).toBe(true);

    // AD-6 secrets populated (director sees active facts, outsiders don't see secrets)
    const allFacts = db.listActiveFacts(created.storyId, created.branchId);
    expect(allFacts.some((f) => !f.isPublic)).toBe(true);
  });

  test('generates a custom world from 1-sentence idea via AI and repairs broken connections through AD-3 validator', async () => {
    let calls = 0;
    const fakeFetch: typeof fetch = (async () => {
      calls++;
      const badOrGood =
        calls === 1
          ? {
              // Attempt 1: broken connection to non-existent 'void' -> must be caught & repaired!
              title: 'Город часовщиков',
              intro: 'Стрелки на башне замерли в полночь.',
              systemMain: 'Нуарный стимпанк.',
              worldState: {
                schemaVersion: 1,
                worldId: 'clockwork',
                playerActorId: 'hero',
                clock: { day: 1, hour: 0, minute: 0 },
                locations: {
                  square: { id: 'square', name: 'Площадь', description: 'Часовая площадь.', connections: ['void'] },
                },
                actors: {
                  hero: { id: 'hero', name: 'Герой', locationId: 'square', isPlayer: true, description: 'Мастер.', stats: { hp: 20 }, relationships: {} },
                },
                items: {},
                quests: {},
                flags: {},
              },
              loreEntries: [],
              facts: [],
            }
          : {
              // Attempt 2: valid connected graph!
              title: 'Город часовщиков',
              intro: 'Стрелки на башне замерли в полночь, а в мастерской тихо тикал медный хронометр.',
              systemMain: 'Нуарный стимпанк, пиши по-русски.',
              worldState: {
                schemaVersion: 1,
                worldId: 'clockwork',
                playerActorId: 'hero',
                clock: { day: 1, hour: 0, minute: 0 },
                locations: {
                  square: { id: 'square', name: 'Часовая площадь', description: 'Площадь под башней.', connections: ['workshop'] },
                  workshop: { id: 'workshop', name: 'Мастерская', description: 'Запах масла и латуни.', connections: ['square'] },
                },
                actors: {
                  hero: { id: 'hero', name: 'Герой', locationId: 'square', isPlayer: true, description: 'Часовщик.', stats: { hp: 20 }, relationships: {} },
                },
                items: {
                  chronometer: { id: 'chronometer', name: 'Хронометр', description: 'Остановившиеся часы.', holderType: 'actor', holderId: 'hero' },
                },
                quests: {
                  fix_tower: { id: 'fix_tower', name: 'Завести башню', description: 'Выяснить причину остановки.', status: 'active', allowedStatuses: ['active', 'completed'] },
                },
                flags: {},
              },
              loreEntries: [
                { id: 'tower-lore', title: 'Главная башня', keys: ['башня', 'часы'], content: 'Башня не останавливалась триста лет.', position: 'before', constant: true, order: 100 },
              ],
              facts: [
                { content: 'Мастер-хранитель исчез из башни за час до полуночи', isPublic: true },
              ],
            };

      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(badOrGood) }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 300, completion_tokens: 250 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const { models, world, wizard } = await bootWizard(fakeFetch);
    models.configureSlot('writer', {
      baseUrl: 'https://api.test/v1',
      apiKey: 'sk-test',
      model: 'writer-pro',
    });

    const created = await wizard.generateFromIdea({
      idea: 'Нуарный город часовщиков, где в полночь остановились все часы',
      heroName: 'Герой',
    });

    expect(calls).toBe(2); // Attempt 1 caught dangling 'void' connection; Attempt 2 repaired!
    expect(created.usedAi).toBe(true);
    const st = world.getWorldState(created.storyId, created.branchId);
    expect(Object.keys(st.locations)).toEqual(['square', 'workshop']);
  });
});
