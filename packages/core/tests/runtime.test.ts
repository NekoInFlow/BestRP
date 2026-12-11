import { describe, expect, test } from 'bun:test';
import { Service } from 'cordis';
import { definePlugin, EngineRuntime } from '../src/index';

declare module 'cordis' {
  interface Context {
    greeter: GreeterService;
  }
}

class GreeterService extends Service {
  constructor(ctx: any) {
    super(ctx, 'greeter');
  }
  greet(name: string): string {
    return `Привет, ${name}`;
  }
}

describe('EngineRuntime — Cordis 4 lifecycle, isolation and sibling communication', () => {
  test('mounts provider and consumer plugins and lets siblings talk via CoreBus', async () => {
    const runtime = new EngineRuntime();
    const log: string[] = [];

    const provider = definePlugin({
      manifest: {
        id: 'provider',
        name: 'Provider',
        version: '0.1.0',
        description: 'Provides greeter service',
      },
      apply(ctx) {
        ctx.plugin(GreeterService);
      },
    });

    const speaker = definePlugin({
      manifest: {
        id: 'speaker',
        name: 'Speaker',
        version: '0.1.0',
        description: 'Uses greeter and emits sibling event',
        inject: ['greeter'],
      },
      async apply(ctx, scope) {
        const msg = ctx.greeter.greet('Мир');
        await scope.emit('speaker.said', { msg }, { branchId: 'main' });
      },
    });

    const listener = definePlugin({
      manifest: {
        id: 'listener',
        name: 'Listener',
        version: '0.1.0',
        description: 'Sibling plugin without parent-child link to speaker',
      },
      apply(_ctx, scope) {
        scope.on<{ msg: string }>('speaker.said', (env) => {
          log.push(`${env.source}:${env.branchId}:${env.payload.msg}`);
        });
      },
    });

    await runtime.register(provider);
    await runtime.register(listener);
    await runtime.register(speaker);
    await runtime.start();

    expect(log).toEqual(['speaker:main:Привет, Мир']);
    expect(runtime.getPluginStatus('provider')?.status).toBe('active');
    expect(runtime.getPluginStatus('speaker')?.status).toBe('active');
    expect(runtime.getPluginStatus('listener')?.status).toBe('active');

    await runtime.stop();
  });

  test('enforces Cordis service isolation: undeclared inject cannot read foreign service', async () => {
    const runtime = new EngineRuntime();
    let caughtError = '';

    const provider = definePlugin({
      manifest: { id: 'provider', name: 'Provider', version: '0.1.0', description: 'Provides greeter' },
      apply(ctx) {
        ctx.plugin(GreeterService);
      },
    });

    const intruder = definePlugin({
      manifest: { id: 'intruder', name: 'Intruder', version: '0.1.0', description: 'Does not declare inject' },
      apply(ctx) {
        try {
          // Attempting to read greeter without declaring inject must be blocked by Cordis proxy
          void (ctx as any).greeter;
        } catch (err) {
          caughtError = (err as Error).message;
        }
      },
    });

    await runtime.register(provider);
    await runtime.register(intruder);
    await runtime.start();

    expect(caughtError.length).toBeGreaterThan(0);
    await runtime.stop();
  });

  test('optional() reads missing service as undefined without hanging in PENDING', async () => {
    const runtime = new EngineRuntime();
    let seenOptional: unknown = 'not-called';

    const consumer = definePlugin({
      manifest: {
        id: 'opt-consumer',
        name: 'Optional Consumer',
        version: '0.1.0',
        description: 'Reads optional service safely',
        optional: ['greeter'],
      },
      apply(_ctx, scope) {
        seenOptional = scope.optional<GreeterService>('greeter');
      },
    });

    await runtime.register(consumer);
    await runtime.start();

    expect(seenOptional).toBeUndefined();
    expect(runtime.getPluginStatus('opt-consumer')?.status).toBe('active');
    await runtime.stop();
  });

  test('Choice 1A: isolates non-critical plugin failure while keeping runtime running', async () => {
    const runtime = new EngineRuntime();
    let healthyStarted = false;

    const broken = definePlugin({
      manifest: { id: 'broken-mod', name: 'Broken Mod', version: '0.1.0', description: 'Throws on start' },
      apply() {
        throw new Error('mod crashed on init');
      },
    });

    const healthy = definePlugin({
      manifest: { id: 'healthy-mod', name: 'Healthy Mod', version: '0.1.0', description: 'Works fine' },
      apply() {
        healthyStarted = true;
      },
    });

    await runtime.register(broken);
    await runtime.register(healthy);
    await runtime.start();

    expect(runtime.state).toBe('running');
    expect(healthyStarted).toBe(true);
    expect(runtime.getPluginStatus('broken-mod')?.status).toBe('failed');
    expect(runtime.getPluginStatus('broken-mod')?.error).toContain('mod crashed on init');
    expect(runtime.getPluginStatus('healthy-mod')?.status).toBe('active');

    await runtime.stop();
  });

  test('Choice 1A: critical plugin failure aborts runtime startup', async () => {
    const runtime = new EngineRuntime();

    const criticalDb = definePlugin({
      manifest: {
        id: 'db',
        name: 'Database',
        version: '0.1.0',
        description: 'Critical database plugin',
        critical: true,
      },
      apply() {
        throw new Error('SQLite file locked');
      },
    });

    await runtime.register(criticalDb);
    await expect(runtime.start()).rejects.toThrow('SQLite file locked');
    expect(runtime.state).toBe('error');
  });

  test('stop() runs plugin dispose hooks and cleans up all event/hook subscriptions', async () => {
    const runtime = new EngineRuntime();
    let disposed = false;
    let eventsAfterStop = 0;

    const p = definePlugin({
      manifest: { id: 'clean-plugin', name: 'Clean', version: '0.1.0', description: 'Tests dispose' },
      apply(_ctx, scope) {
        scope.on('after.stop', () => {
          eventsAfterStop++;
        });
        scope.onDispose(() => {
          disposed = true;
        });
      },
    });

    await runtime.register(p);
    await runtime.start();
    await runtime.stop();

    await runtime.bus.emit({ type: 'after.stop', source: 'test', payload: {} });

    expect(disposed).toBe(true);
    expect(eventsAfterStop).toBe(0);
    expect(runtime.state).toBe('stopped');
  });

  test('rejects duplicate plugin ids clearly', async () => {
    const runtime = new EngineRuntime();
    const a = definePlugin({
      manifest: { id: 'dup', name: 'A', version: '0.1.0', description: 'A' },
      apply() {},
    });
    const b = definePlugin({
      manifest: { id: 'dup', name: 'B', version: '0.1.0', description: 'B' },
      apply() {},
    });

    await runtime.register(a);
    await expect(runtime.register(b)).rejects.toThrow(/already registered/i);
  });

  test('mounts consumer cleanly even when registered BEFORE its provider', async () => {
    const runtime = new EngineRuntime();
    let greeting = '';

    const consumer = definePlugin({
      manifest: {
        id: 'early-consumer',
        name: 'Early Consumer',
        version: '0.1.0',
        description: 'Registered before provider',
        inject: ['greeter'],
      },
      apply(ctx) {
        greeting = ctx.greeter.greet('Порядок не важен');
      },
    });

    const provider = definePlugin({
      manifest: {
        id: 'late-provider',
        name: 'Late Provider',
        version: '0.1.0',
        description: 'Registered after consumer',
      },
      apply(ctx) {
        ctx.use(GreeterService);
      },
    });

    await runtime.register(consumer);
    await runtime.register(provider);
    await runtime.start();

    expect(greeting).toBe('Привет, Порядок не важен');
    expect(runtime.getPluginStatus('early-consumer')?.status).toBe('active');
    expect(runtime.getPluginStatus('late-provider')?.status).toBe('active');
    await runtime.stop();
  });

  test('isolates plugin with missing required inject dependency instead of hanging', async () => {
    const runtime = new EngineRuntime({ startupTimeoutMs: 150 });
    let healthyRan = false;

    const orphan = definePlugin({
      manifest: {
        id: 'orphan-mod',
        name: 'Orphan',
        version: '0.1.0',
        description: 'Requires non-existent service',
        inject: ['missing_service'],
      },
      apply() {},
    });

    const healthy = definePlugin({
      manifest: {
        id: 'healthy',
        name: 'Healthy',
        version: '0.1.0',
        description: 'Should still start',
      },
      apply() {
        healthyRan = true;
      },
    });

    await runtime.register(orphan);
    await runtime.register(healthy);
    await runtime.start();

    expect(healthyRan).toBe(true);
    expect(runtime.getPluginStatus('healthy')?.status).toBe('active');
    expect(runtime.getPluginStatus('orphan-mod')?.status).toBe('failed');
    expect(runtime.getPluginStatus('orphan-mod')?.error).toContain('missing_service');
    await runtime.stop();
  });
});
