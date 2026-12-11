import type {
  EmitInput,
  EventEnvelope,
  EventHandler,
  HookContext,
  HookHandler,
  HookRunOptions,
  HookRunResult,
  HookTapOptions,
} from './types';

interface EventSubscription {
  readonly owner: string;
  readonly handler: EventHandler<any>;
}

interface HookEntry {
  readonly owner: string;
  readonly priority: number;
  readonly seq: number;
  readonly handler: HookHandler<any>;
}

export interface CoreBusOptions {
  readonly onError?: (owner: string, error: Error, context: string) => void;
}

/**
 * Shared sibling EventBus + generic async Hook Pipeline.
 * Solves Cordis's parent-only event bubbling and provides priority-ordered,
 * cancellable extension points without hardcoding domain hooks in Core.
 */
export class CoreBus {
  private readonly listeners = new Map<string, Set<EventSubscription>>();
  private readonly hooks = new Map<string, HookEntry[]>();
  private readonly onError: (owner: string, error: Error, context: string) => void;
  private seq = 0;

  constructor(options: CoreBusOptions = {}) {
    this.onError =
      options.onError ??
      ((owner, error, context) => {
        console.error(`[bestrp/core] Error in plugin "${owner}" (${context}):`, error);
      });
  }

  on<T = unknown>(type: string, handler: EventHandler<T>, owner: string): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    const sub: EventSubscription = { owner, handler };
    set.add(sub);

    return () => {
      set?.delete(sub);
      if (set && set.size === 0) {
        this.listeners.delete(type);
      }
    };
  }

  async emit<T = unknown>(input: EmitInput<T>): Promise<void> {
    const subs = this.listeners.get(input.type);
    if (!subs || subs.size === 0) return;

    const envelope: EventEnvelope<T> = {
      type: input.type,
      source: input.source,
      timestamp: Date.now(),
      payload: input.payload,
      storyId: input.storyId,
      branchId: input.branchId,
      turnId: input.turnId,
      correlationId: input.correlationId,
    };

    // Snapshot to stay safe if a listener unsubscribes during dispatch
    for (const sub of [...subs]) {
      try {
        await sub.handler(envelope);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        this.onError(sub.owner, error, `event:${input.type}`);
      }
    }
  }

  tap<T = unknown>(hookName: string, options: HookTapOptions<T>): () => void {
    let list = this.hooks.get(hookName);
    if (!list) {
      list = [];
      this.hooks.set(hookName, list);
    }
    const entry: HookEntry = {
      owner: options.owner,
      priority: options.priority ?? 100,
      seq: this.seq++,
      handler: options.handler,
    };
    list.push(entry);
    list.sort((a, b) => a.priority - b.priority || a.seq - b.seq);

    return () => {
      const current = this.hooks.get(hookName);
      if (!current) return;
      const idx = current.indexOf(entry);
      if (idx !== -1) current.splice(idx, 1);
      if (current.length === 0) this.hooks.delete(hookName);
    };
  }

  async runHook<T = unknown>(
    hookName: string,
    initialPayload: T,
    options: HookRunOptions,
  ): Promise<HookRunResult<T>> {
    let payload = initialPayload;

    if (options.signal?.aborted) {
      return {
        payload,
        aborted: true,
        reason: formatAbortReason(options.signal.reason),
      };
    }

    const list = this.hooks.get(hookName);
    if (!list || list.length === 0) {
      return { payload, aborted: false };
    }

    let vetoed = false;
    let vetoReason: string | undefined;

    const ctx: HookContext = {
      ...options,
      hookName,
      veto(reason: string) {
        vetoed = true;
        vetoReason = reason;
      },
    };

    for (const entry of [...list]) {
      if (options.signal?.aborted) {
        return {
          payload,
          aborted: true,
          reason: formatAbortReason(options.signal.reason),
        };
      }

      try {
        const next = await entry.handler(payload, ctx);
        if (next !== undefined) {
          payload = next;
        }
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        this.onError(entry.owner, error, `hook:${hookName}`);
      }

      if (vetoed) {
        return { payload, aborted: true, reason: vetoReason };
      }
      if (options.signal?.aborted) {
        return {
          payload,
          aborted: true,
          reason: formatAbortReason(options.signal.reason),
        };
      }
    }

    return { payload, aborted: false };
  }

  disposeOwner(owner: string): void {
    for (const [type, set] of this.listeners.entries()) {
      for (const sub of set) {
        if (sub.owner === owner) set.delete(sub);
      }
      if (set.size === 0) this.listeners.delete(type);
    }

    for (const [name, list] of this.hooks.entries()) {
      const remaining = list.filter((entry) => entry.owner !== owner);
      if (remaining.length === 0) {
        this.hooks.delete(name);
      } else {
        this.hooks.set(name, remaining);
      }
    }
  }
}

function formatAbortReason(reason: unknown): string {
  if (typeof reason === 'string' && reason.length > 0) return reason;
  if (reason instanceof Error) return reason.message;
  return 'aborted';
}
