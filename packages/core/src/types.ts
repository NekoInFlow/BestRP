import type { Context } from 'cordis';

/** Extensible service map augmented by plugins via `declare module '@bestrp/core'`. */
export interface BestRPServices {}

declare module 'cordis' {
  interface Context extends BestRPServices {}
}

export type RuntimeState = 'idle' | 'starting' | 'running' | 'stopping' | 'stopped' | 'error';

export type PluginLifecycleStatus = 'registered' | 'active' | 'failed' | 'stopped';

export interface PluginManifest {
  /** Unique identifier (e.g. 'db', 'world', 'dice'). */
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly description: string;
  /** If true, failure during startup aborts the entire runtime (e.g. db plugin). */
  readonly critical?: boolean;
  /** Required Cordis service keys. */
  readonly inject?: readonly string[];
  /** Optional Cordis service keys read via scope.optional(). */
  readonly optional?: readonly string[];
  /** Reserved permission declarations for future sandbox enforcement. */
  readonly permissions?: readonly string[];
  readonly defaultConfig?: Record<string, unknown>;
}

export interface EventEnvelope<T = unknown> {
  readonly type: string;
  readonly source: string;
  readonly timestamp: number;
  readonly payload: T;
  readonly storyId?: string;
  readonly branchId?: string;
  readonly turnId?: string;
  readonly correlationId?: string;
}

export interface EmitInput<T = unknown> {
  readonly type: string;
  readonly source: string;
  readonly payload: T;
  readonly storyId?: string;
  readonly branchId?: string;
  readonly turnId?: string;
  readonly correlationId?: string;
}

export type EventHandler<T = unknown> = (envelope: EventEnvelope<T>) => void | Promise<void>;

export interface HookRunOptions {
  readonly source: string;
  readonly storyId?: string;
  readonly branchId?: string;
  readonly turnId?: string;
  readonly correlationId?: string;
  readonly signal?: AbortSignal;
}

export interface HookContext extends HookRunOptions {
  readonly hookName: string;
  veto(reason: string): void;
}

export type HookHandler<T = unknown> = (
  payload: T,
  ctx: HookContext,
) => T | void | Promise<T | void>;

export interface HookTapOptions<T = unknown> {
  readonly owner: string;
  readonly priority?: number;
  readonly handler: HookHandler<T>;
}

export interface HookRunResult<T = unknown> {
  readonly payload: T;
  readonly aborted: boolean;
  readonly reason?: string;
}

export interface PluginRecord {
  readonly id: string;
  readonly manifest: PluginManifest;
  readonly external: boolean;
  status: PluginLifecycleStatus;
  error?: string;
}

export interface PluginScope {
  readonly pluginId: string;
  /** Register a service on Cordis so dependent plugins can declare inject: [serviceKey]. */
  provide<T = unknown>(serviceKey: string, value: T): () => void;
  optional<T = unknown>(serviceKey: string): T | undefined;
  emit<T = unknown>(
    type: string,
    payload: T,
    meta?: Pick<EmitInput, 'storyId' | 'branchId' | 'turnId' | 'correlationId'>,
  ): Promise<void>;
  on<T = unknown>(type: string, handler: EventHandler<T>): () => void;
  tap<T = unknown>(
    hookName: string,
    options: Omit<HookTapOptions<T>, 'owner'>,
  ): () => void;
  runHook<T = unknown>(
    hookName: string,
    payload: T,
    meta?: Omit<HookRunOptions, 'source'>,
  ): Promise<HookRunResult<T>>;
  onDispose(fn: () => void | Promise<void>): void;
}

export interface BestRPPlugin<TConfig extends Record<string, unknown> = Record<string, unknown>> {
  readonly manifest: PluginManifest;
  apply(ctx: Context, scope: PluginScope, config: TConfig): void | Promise<void>;
}

export interface ExternalLoadFailure {
  readonly dirName: string;
  readonly path: string;
  readonly error: string;
}

export interface ExternalLoadReport {
  readonly loaded: string[];
  readonly failed: ExternalLoadFailure[];
}
