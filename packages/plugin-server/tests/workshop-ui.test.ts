import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin } from '@bestrp/plugin-db';
import { createWorldPlugin } from '@bestrp/plugin-world';
import { createBranchesPlugin } from '@bestrp/plugin-branches';
import { createModelsPlugin } from '@bestrp/plugin-models';
import { createContextPlugin } from '@bestrp/plugin-context';
import { createServerPlugin, type ServerService } from '../src/index';
import { createUiPlugin } from '../../plugin-ui/src/index';

const runtimes: EngineRuntime[] = [];

async function bootServerWithUi() {
  const runtime = new EngineRuntime();
  runtimes.push(runtime);

  await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
  await runtime.register(createWorldPlugin());
  await runtime.register(createBranchesPlugin());
  await runtime.register(createModelsPlugin());
  await runtime.register(createContextPlugin());
  await runtime.register(
    createServerPlugin({ port: 0, host: '127.0.0.1', getPluginRecords: () => runtime.getPlugins() }),
  );
  await runtime.register(createUiPlugin());
  await runtime.start();

  const server = runtime.ctx.reflect.get('server', false) as ServerService;
  return { baseUrl: server.getUrl() };
}

afterEach(async () => {
  while (runtimes.length > 0) await runtimes.pop()!.stop();
});

describe('Мастерская: Пульт из вкладок (09-PLAN 2.4)', () => {
  test('на экране есть вкладки Мир, Люди, Тайны, Старт и формы создания', async () => {
    const { baseUrl } = await bootServerWithUi();
    const html = await (await fetch(`${baseUrl}/`)).text();

    for (const tab of ['world', 'people', 'sim', 'lore', 'facts', 'start', 'prompt']) {
      expect(html).toContain(`data-tab="${tab}"`);
    }
    expect(html).toContain('Тайны');
    expect(html).toContain('dir-places-list');
    expect(html).toContain('add-place-btn');
    expect(html).toContain('connect-btn');
    expect(html).toContain('add-actor-btn');
    expect(html).toContain('save-start-btn');
    expect(html).toContain('add-law-btn');
    expect(html).toContain('dir-bricks');
    expect(html).toContain('sheet-card');
    expect(html).toContain('save-sheet-btn');
    expect(html).toContain('sheet-speech-tags');
    expect(html).toContain('passport-card');
    expect(html).toContain('passport-secret-toggle');
    expect(html).toContain('passport-knows');
    expect(html).toContain('Из готового');
    expect(html).toContain('dir-laws-list');
    expect(html).toContain('Закон мира (всегда в промпте)');
    expect(html).toContain('start-hooks');
  });

  test('скрипт интерфейса собирается без ошибок', async () => {
    const { baseUrl } = await bootServerWithUi();
    const html = await (await fetch(`${baseUrl}/`)).text();

    const match = html.match(/<script>([\s\S]*?)<\/script>/);
    expect(match).toBeTruthy();

    // Любая сломанная строка (например, настоящий перевод строки внутри кавычек) упадёт здесь.
    expect(() => new Function(match![1]!)).not.toThrow();
  });
});
