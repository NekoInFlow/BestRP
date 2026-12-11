import type { BestRPPlugin } from './types';

export function definePlugin<TConfig extends Record<string, unknown> = Record<string, unknown>>(
  plugin: BestRPPlugin<TConfig>,
): BestRPPlugin<TConfig> {
  return plugin;
}

export { Context, Service } from 'cordis';
export { CoreBus, type CoreBusOptions } from './bus';
export { EngineRuntime, validateManifest, type EngineRuntimeOptions } from './runtime';
export { loadExternalPlugins } from './loader';
export type {
  BestRPPlugin,
  BestRPServices,
  EmitInput,
  EventEnvelope,
  EventHandler,
  ExternalLoadFailure,
  ExternalLoadReport,
  HookContext,
  HookHandler,
  HookRunOptions,
  HookRunResult,
  HookTapOptions,
  PluginLifecycleStatus,
  PluginManifest,
  PluginRecord,
  PluginScope,
  RuntimeState,
} from './types';
