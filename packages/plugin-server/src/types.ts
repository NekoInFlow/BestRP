import type { PluginRecord } from '@bestrp/core';

export interface UiProvider {
  renderIndexHtml(): string;
}

export interface ServerPluginOptions {
  readonly port?: number;
  readonly host?: string;
  readonly getPluginRecords?: () => PluginRecord[];
}

export interface ServerService {
  readonly port: number;
  readonly host: string;
  getUrl(): string;
  setUiProvider(provider: UiProvider | null): void;
  stop(): void;
}
