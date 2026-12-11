import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import { renderNightChronicleHtml } from './html';

export function createUiPlugin(): BestRPPlugin {
  return definePlugin({
    manifest: {
      id: 'ui',
      name: 'Интерфейс «Ночная хроника»',
      version: '0.1.0',
      description: 'Подключаемый веб-интерфейс и Пульт Режиссёра (не вшит в ядро или сервер).',
      inject: ['server'],
    },
    apply(ctx, scope) {
      ctx.server.setUiProvider({
        renderIndexHtml: renderNightChronicleHtml,
      });
      scope.onDispose(() => {
        ctx.server.setUiProvider(null);
      });
    },
  });
}

export { renderNightChronicleHtml } from './html';
