import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import { SqliteDbService } from './db-service';
import type { DbPluginConfig, DbService } from './types';

declare module '@bestrp/core' {
  interface BestRPServices {
    db: DbService;
  }
}

export function createDbPlugin(): BestRPPlugin<DbPluginConfig> {
  return definePlugin<DbPluginConfig>({
    manifest: {
      id: 'db',
      name: 'База данных SQLite',
      version: '0.1.0',
      description: 'Единственный владелец SQLite (AD-1): ветки, события, факты с AD-6, русский FTS5 и ящики плагинов.',
      critical: true,
      defaultConfig: {
        dbPath: 'data/bestrp.sqlite',
      },
    },
    apply(_ctx, scope, config) {
      const dbPath = typeof config.dbPath === 'string' && config.dbPath.length > 0
        ? config.dbPath
        : 'data/bestrp.sqlite';

      const service = new SqliteDbService(dbPath);
      scope.provide('db', service);
      scope.onDispose(() => {
        service.close();
      });
    },
  });
}

export { SqliteDbService } from './db-service';
export {
  STATE_CHANGE_RU,
  classifyRussianFactPair,
  hasStateChangeRu,
  normalizeRuText,
  stemRuForFts,
  stemRuToken,
  type FactPairRelation,
} from './russian';
export type {
  AddFactInput,
  BranchAncestrySlice,
  BranchRecord,
  DbPluginConfig,
  DbService,
  EpistemicState,
  EventRecord,
  FactKnowledgeRecord,
  FactRecord,
  FactType,
  KnowledgeInput,
  PluginDataWriteInput,
  RecordLifecycle,
  SearchFactsDirectorInput,
  SearchFactsInput,
  StoryRecord,
  TrustLevel,
} from './types';
