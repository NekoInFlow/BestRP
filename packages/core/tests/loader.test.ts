import { afterEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EngineRuntime, loadExternalPlugins } from '../src/index';

const tempDirs: string[] = [];

function makeTempPluginsDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'bestrp-plugins-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('External plugins/ directory loader', () => {
  test('returns empty report when plugins directory does not exist', async () => {
    const runtime = new EngineRuntime();
    const report = await loadExternalPlugins(runtime, join(tmpdir(), 'non-existent-bestrp-dir-9999'));

    expect(report.loaded).toEqual([]);
    expect(report.failed).toEqual([]);
  });

  test('loads valid external plugin and isolates broken sibling plugin in same directory', async () => {
    const dir = makeTempPluginsDir();

    // Valid external plugin
    const goodDir = join(dir, 'good-ext');
    mkdirSync(goodDir);
    writeFileSync(
      join(goodDir, 'index.ts'),
      `export default {
        manifest: {
          id: 'ext-good',
          name: 'Good External',
          version: '1.0.0',
          description: 'Loaded from disk'
        },
        apply(_ctx, scope) {
          scope.tap('ext:test', {
            priority: 50,
            handler: (p) => ({ ...p, touchedByGood: true })
          });
        }
      };`,
    );

    // Broken external plugin (invalid export / missing manifest)
    const badDir = join(dir, 'bad-ext');
    mkdirSync(badDir);
    writeFileSync(join(badDir, 'index.ts'), `export default { broken: true };`);

    const runtime = new EngineRuntime();
    const report = await loadExternalPlugins(runtime, dir);
    await runtime.start();

    expect(report.loaded).toEqual(['ext-good']);
    expect(report.failed.length).toBe(1);
    expect(report.failed[0]?.dirName).toBe('bad-ext');

    const hookRes = await runtime.bus.runHook('ext:test', { touchedByGood: false }, { source: 'test' });
    expect(hookRes.payload.touchedByGood).toBe(true);

    await runtime.stop();
  });
});
