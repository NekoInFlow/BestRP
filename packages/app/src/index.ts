import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { EngineRuntime, loadExternalPlugins } from '@bestrp/core';
import { createDbPlugin } from '@bestrp/plugin-db';
import { createWorldPlugin } from '@bestrp/plugin-world';
import { createBranchesPlugin } from '@bestrp/plugin-branches';
import { createModelsPlugin } from '@bestrp/plugin-models';
import { createContextPlugin } from '@bestrp/plugin-context';
import { createLorebookPlugin } from '@bestrp/plugin-lorebook';
import { createMemoryPlugin } from '@bestrp/plugin-memory';
import { createCardsPlugin } from '@bestrp/plugin-cards';
import { createWizardPlugin } from '@bestrp/plugin-wizard';
import { createTurnPlugin } from '@bestrp/plugin-turn';
import { createSchedulesPlugin } from '@bestrp/plugin-schedules';
import { createSimulationPlugin } from '@bestrp/plugin-simulation';
import { createServerPlugin, type ServerService } from '@bestrp/plugin-server';
import { createUiPlugin } from '@bestrp/plugin-ui';

function resolvePluginsDir(): string {
  const cwdPlugins = resolve(process.cwd(), 'plugins');
  if (existsSync(cwdPlugins)) return cwdPlugins;
  return resolve(dirname(process.execPath), 'plugins');
}

export async function startApp(options: { port?: number; dbPath?: string; pluginsDir?: string } = {}) {
  const runtime = new EngineRuntime();
  const port = options.port ?? Number(process.env.PORT ?? 3777);
  const dbPath = options.dbPath ?? process.env.BESTRP_DB ?? 'data/bestrp.sqlite';
  const pluginsDir = options.pluginsDir ?? resolvePluginsDir();

  await runtime.register(createDbPlugin(), { dbPath });
  await runtime.register(createWorldPlugin());
  await runtime.register(createBranchesPlugin());
  await runtime.register(createModelsPlugin());
  await runtime.register(createContextPlugin());
  await runtime.register(createLorebookPlugin());
  await runtime.register(createMemoryPlugin());
  await runtime.register(createCardsPlugin());
  await runtime.register(createWizardPlugin());
  await runtime.register(createTurnPlugin());
  await runtime.register(createSchedulesPlugin());
  await runtime.register(createSimulationPlugin());
  await runtime.register(
    createServerPlugin({
      port,
      host: '127.0.0.1',
      getPluginRecords: () => runtime.getPlugins(),
    }),
  );
  await runtime.register(createUiPlugin());

  const extReport = await loadExternalPlugins(runtime, pluginsDir);
  await runtime.start();

  const server = runtime.ctx.reflect.get('server', false) as ServerService;
  return { runtime, server, extReport, pluginsDir };
}

function openBrowserUrl(url: string): void {
  if (process.env.BESTRP_NO_OPEN === '1') return;
  try {
    if (process.platform === 'win32') {
      Bun.spawn(['cmd', '/c', 'start', '', url], { stdout: 'ignore', stderr: 'ignore' });
    } else if (process.platform === 'darwin') {
      Bun.spawn(['open', url], { stdout: 'ignore', stderr: 'ignore' });
    } else {
      Bun.spawn(['xdg-open', url], { stdout: 'ignore', stderr: 'ignore' });
    }
  } catch {
    // Headless environment — URL is already printed to console
  }
}

if (import.meta.main) {
  const { runtime, server, extReport, pluginsDir } = await startApp();
  const url = server.getUrl();
  console.log(`BestRP запущен: ${url}`);
  console.log(`Папка внешних плагинов: ${pluginsDir}`);
  console.log(`Загружено внешних плагинов: ${extReport.loaded.join(', ') || 'нет'}`);
  if (extReport.failed.length > 0) {
    console.warn('Ошибки внешних плагинов:', extReport.failed);
  }
  openBrowserUrl(url);

  const shutdown = async () => {
    await runtime.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
