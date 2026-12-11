import { Context, type Fiber } from 'cordis';
import { CoreBus, type CoreBusOptions } from './bus';
import type {
  BestRPPlugin,
  PluginManifest,
  PluginRecord,
  PluginScope,
  RuntimeState,
} from './types';

// Cordis FiberState enum values (from cordis/lib/fiber.d.ts)
const FIBER_PENDING = 0;
const FIBER_LOADING = 1;
const FIBER_ACTIVE = 2;

interface RegisteredEntry {
  readonly plugin: BestRPPlugin<any>;
  readonly config: Record<string, unknown>;
  readonly record: PluginRecord;
  readonly disposers: Array<() => void | Promise<void>>;
  fiber?: Fiber;
  applyError?: Error;
  applyPromise?: Promise<void>;
}

export interface EngineRuntimeOptions {
  readonly onBusError?: CoreBusOptions['onError'];
  /** Max time to wait for pending inject dependencies during start(). Default: 500ms. */
  readonly startupTimeoutMs?: number;
}

export function validateManifest(manifest: unknown): manifest is PluginManifest {
  if (!manifest || typeof manifest !== 'object') return false;
  const m = manifest as Record<string, unknown>;
  if (typeof m.id !== 'string' || m.id.trim().length === 0) return false;
  if (typeof m.name !== 'string' || m.name.trim().length === 0) return false;
  if (typeof m.version !== 'string' || m.version.trim().length === 0) return false;
  if (typeof m.description !== 'string') return false;
  if (m.inject !== undefined && !Array.isArray(m.inject)) return false;
  if (m.optional !== undefined && !Array.isArray(m.optional)) return false;
  if (m.permissions !== undefined && !Array.isArray(m.permissions)) return false;
  return true;
}

export class EngineRuntime {
  readonly ctx: Context;
  readonly bus: CoreBus;
  private readonly startupTimeoutMs: number;
  private _state: RuntimeState = 'idle';
  private readonly entries = new Map<string, RegisteredEntry>();

  constructor(options: EngineRuntimeOptions = {}) {
    this.ctx = new Context();
    this.bus = new CoreBus({ onError: options.onBusError });
    this.startupTimeoutMs = options.startupTimeoutMs ?? 500;
  }

  get state(): RuntimeState {
    return this._state;
  }

  async register<TConfig extends Record<string, unknown>>(
    plugin: BestRPPlugin<TConfig>,
    config?: Partial<TConfig>,
    options: { external?: boolean } = {},
  ): Promise<void> {
    if (!plugin || typeof plugin.apply !== 'function' || !validateManifest(plugin.manifest)) {
      throw new Error('Invalid BestRP plugin: missing valid manifest or apply()');
    }

    const { id } = plugin.manifest;
    if (this.entries.has(id)) {
      throw new Error(`Plugin "${id}" is already registered`);
    }

    const mergedConfig: Record<string, unknown> = {
      ...(plugin.manifest.defaultConfig ?? {}),
      ...(config ?? {}),
    };

    const entry: RegisteredEntry = {
      plugin,
      config: mergedConfig,
      record: {
        id,
        manifest: plugin.manifest,
        external: Boolean(options.external),
        status: 'registered',
      },
      disposers: [],
    };

    this.entries.set(id, entry);

    if (this._state === 'running') {
      await this.mountBatch([entry]);
    }
  }

  async start(): Promise<void> {
    if (this._state === 'running') return;
    this._state = 'starting';

    try {
      const pendingEntries = [...this.entries.values()].filter(
        (e) => e.record.status === 'registered',
      );
      await this.mountBatch(pendingEntries);
      this._state = 'running';
    } catch (err) {
      this._state = 'error';
      await this.cleanupAll();
      throw err;
    }
  }

  async stop(): Promise<void> {
    if (this._state === 'stopped' || this._state === 'idle') {
      this._state = 'stopped';
      return;
    }
    this._state = 'stopping';
    await this.cleanupAll();
    this._state = 'stopped';
  }

  getPlugins(): PluginRecord[] {
    return [...this.entries.values()].map((e) => ({ ...e.record }));
  }

  getPluginStatus(id: string): PluginRecord | undefined {
    const entry = this.entries.get(id);
    return entry ? { ...entry.record } : undefined;
  }

  private async mountBatch(batch: RegisteredEntry[]): Promise<void> {
    if (batch.length === 0) return;

    // Phase 1: attach all fibers so providers can satisfy out-of-order consumers
    for (const entry of batch) {
      this.attachFiber(entry);
    }

    // Phase 2: wait until all fibers finish loading or timeout on missing inject deps
    await this.waitForBatchSettle(batch);

    // Phase 3: verify final fiber state and enforce Choice 1A (critical vs isolated fail)
    let criticalError: Error | undefined;

    for (const entry of batch) {
      const { manifest } = entry.plugin;
      const fiberState = (entry.fiber as unknown as { state?: number } | undefined)?.state;

      if (entry.applyError) {
        await this.markFailed(entry, entry.applyError.message);
        if (manifest.critical && !criticalError) {
          criticalError = entry.applyError;
        }
        continue;
      }

      if (fiberState !== FIBER_ACTIVE) {
        const missing = (manifest.inject ?? []).filter(
          (key) => this.ctx.reflect.get(key, false) === undefined,
        );
        const msg =
          missing.length > 0
            ? `Missing required service(s): ${missing.join(', ')}`
            : `Plugin "${manifest.id}" did not reach ACTIVE state (state=${String(fiberState)})`;
        await this.markFailed(entry, msg);
        if (manifest.critical && !criticalError) {
          criticalError = new Error(msg);
        }
        continue;
      }

      entry.record.status = 'active';
    }

    if (criticalError) {
      throw criticalError;
    }
  }

  private attachFiber(entry: RegisteredEntry): void {
    const { manifest } = entry.plugin;
    const { id } = manifest;

    const component = {
      name: id,
      inject: manifest.inject ? [...manifest.inject] : undefined,
      apply: (pluginCtx: Context) => {
        const scope = this.createScope(pluginCtx, entry);
        const run = Promise.resolve()
          .then(() => entry.plugin.apply(pluginCtx, scope, entry.config))
          .catch((err) => {
            entry.applyError = err instanceof Error ? err : new Error(String(err));
            this.bus.disposeOwner(id);
            throw entry.applyError;
          });
        entry.applyPromise = run;
        return run;
      },
    };

    entry.fiber = this.ctx.use(component);
  }

  private async waitForBatchSettle(batch: RegisteredEntry[]): Promise<void> {
    const deadline = Date.now() + this.startupTimeoutMs;

    while (true) {
      // Await any running fiber promises that have already started
      for (const entry of batch) {
        if (entry.applyPromise) {
          await entry.applyPromise.catch(() => {});
        }
        if (entry.fiber) {
          const state = (entry.fiber as unknown as { state?: number }).state;
          if (state === FIBER_LOADING) {
            await Promise.resolve(entry.fiber).catch(() => {});
          }
        }
      }

      const unresolved = batch.filter((entry) => {
        if (entry.applyError) return false;
        const state = (entry.fiber as unknown as { state?: number } | undefined)?.state;
        return state === FIBER_PENDING || state === FIBER_LOADING;
      });

      if (unresolved.length === 0) return;

      // If all unresolved fibers are PENDING and their required inject services are absent,
      // wait briefly in case an async provider is still activating, then stop at deadline.
      if (Date.now() >= deadline) return;
      await Bun.sleep(10);
    }
  }

  private async markFailed(entry: RegisteredEntry, message: string): Promise<void> {
    entry.record.status = 'failed';
    entry.record.error = message;
    this.bus.disposeOwner(entry.record.id);

    if (entry.fiber) {
      try {
        await entry.fiber.dispose();
      } catch {
        // Ignore teardown errors on already failed/pending fiber
      }
      entry.fiber = undefined;
    }
  }

  private createScope(pluginCtx: Context, entry: RegisteredEntry): PluginScope {
    const id = entry.record.id;

    return {
      pluginId: id,
      provide: <T = unknown>(serviceKey: string, value: T): (() => void) => {
        return pluginCtx.provide(serviceKey, value);
      },
      optional: <T = unknown>(serviceKey: string): T | undefined => {
        // Cordis 4 proven pattern: read optional services via reflect.get(key, false)
        // so plugins never stall in PENDING state when optional services are absent.
        return pluginCtx.reflect.get(serviceKey, false) as T | undefined;
      },
      emit: (type, payload, meta) =>
        this.bus.emit({
          type,
          source: id,
          payload,
          ...meta,
        }),
      on: (type, handler) => this.bus.on(type, handler, id),
      tap: (hookName, options) =>
        this.bus.tap(hookName, {
          ...options,
          owner: id,
        }),
      runHook: (hookName, payload, meta) =>
        this.bus.runHook(hookName, payload, {
          source: id,
          ...meta,
        }),
      onDispose: (fn) => {
        entry.disposers.push(fn);
      },
    };
  }

  private async cleanupAll(): Promise<void> {
    const reversed = [...this.entries.values()].reverse();

    for (const entry of reversed) {
      this.bus.disposeOwner(entry.record.id);

      for (const disposeFn of [...entry.disposers].reverse()) {
        try {
          await disposeFn();
        } catch {
          // Never block shutdown of remaining plugins
        }
      }
      entry.disposers.length = 0;

      if (entry.fiber) {
        try {
          await entry.fiber.dispose();
        } catch {
          // Ignore already disposed fibers
        }
        entry.fiber = undefined;
      }

      if (entry.record.status === 'active') {
        entry.record.status = 'stopped';
      }
    }
  }
}
