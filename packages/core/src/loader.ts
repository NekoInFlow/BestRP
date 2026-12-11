import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { EngineRuntime, validateManifest } from './runtime';
import type { BestRPPlugin, ExternalLoadFailure, ExternalLoadReport } from './types';

function resolvePluginEntry(pluginDir: string): string | undefined {
  const pkgPath = join(pluginDir, 'package.json');
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as {
        module?: string;
        main?: string;
      };
      const candidate = pkg.module ?? pkg.main;
      if (candidate) {
        const full = join(pluginDir, candidate);
        if (existsSync(full)) return full;
      }
    } catch {
      // Fall through to index.ts / index.js lookup
    }
  }

  for (const file of ['index.ts', 'index.js', 'index.mjs']) {
    const full = join(pluginDir, file);
    if (existsSync(full)) return full;
  }

  return undefined;
}

function extractPluginExport(mod: Record<string, unknown>): BestRPPlugin | undefined {
  const candidate = (mod.default ?? mod.plugin) as Record<string, unknown> | undefined;
  if (
    candidate &&
    typeof candidate === 'object' &&
    typeof candidate.apply === 'function' &&
    validateManifest(candidate.manifest)
  ) {
    return candidate as unknown as BestRPPlugin;
  }
  return undefined;
}

/**
 * Discovers and registers external plugins located in `pluginsDir`.
 * Choice 1A: broken external plugins are isolated and reported without aborting startup.
 */
export async function loadExternalPlugins(
  runtime: EngineRuntime,
  pluginsDir: string,
): Promise<ExternalLoadReport> {
  const loaded: string[] = [];
  const failed: ExternalLoadFailure[] = [];

  if (!existsSync(pluginsDir)) {
    return { loaded, failed };
  }

  const entries = readdirSync(pluginsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const dirent of entries) {
    const dirPath = join(pluginsDir, dirent.name);
    const entryFile = resolvePluginEntry(dirPath);

    if (!entryFile) {
      failed.push({
        dirName: dirent.name,
        path: dirPath,
        error: 'No entry file found (expected package.json main/module or index.ts/index.js)',
      });
      continue;
    }

    try {
      const mod = (await import(pathToFileURL(entryFile).href)) as Record<string, unknown>;
      const plugin = extractPluginExport(mod);

      if (!plugin) {
        failed.push({
          dirName: dirent.name,
          path: entryFile,
          error: 'Module does not export a valid BestRP plugin (manifest + apply)',
        });
        continue;
      }

      await runtime.register(plugin, undefined, { external: true });
      loaded.push(plugin.manifest.id);
    } catch (err) {
      failed.push({
        dirName: dirent.name,
        path: entryFile,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return { loaded, failed };
}
