import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import { BunServerService } from './server-service';
import type { ServerPluginOptions, ServerService } from './types';

declare module '@bestrp/core' {
  interface BestRPServices {
    server: ServerService;
  }
}

export function createServerPlugin(options: ServerPluginOptions = {}): BestRPPlugin {
  return definePlugin({
    manifest: {
      id: 'server',
      name: 'Локальный HTTP/SSE сервер API',
      version: '0.1.0',
      description: 'API мира, стриминг ходов (idleTimeout=255), Пульт Режиссёра и слот подключения UI-плагина.',
      inject: ['db', 'world', 'branches', 'models', 'context'],
    },
    apply(ctx, scope) {
      const service = new BunServerService(
        {
          db: ctx.db,
          world: ctx.world,
          branches: ctx.branches,
          models: ctx.models,
          context: ctx.context,
          scope,
        },
        options,
      );
      scope.provide('server', service);
      scope.onDispose(() => {
        service.stop();
      });
    },
  });
}

export { BunServerService } from './server-service';
export {
  buildDemoTurnProposal,
  createPortCityWorldState,
  PORT_CITY_INTRO_TEXT,
} from './starter-world';
export type { ServerPluginOptions, ServerService, UiProvider } from './types';
