import { definePlugin, type BestRPPlugin } from '@bestrp/core';
import { CardsServiceImpl, createMinimalPngWithCard } from './cards-service';
import type { CardsService } from './types';

declare module '@bestrp/core' {
  interface BestRPServices {
    cards: CardsService;
  }
}

export function createCardsPlugin(): BestRPPlugin {
  return definePlugin({
    manifest: {
      id: 'cards',
      name: 'Импорт и экспорт карточек (PNG v2 / CCv3)',
      version: '0.1.0',
      description: 'Чтение/запись карточек SillyTavern (PNG/JSON), перенос лорбуков и жёсткая вырезка скриптов (Тест №1, №8).',
      inject: ['db', 'lorebook'],
    },
    apply(ctx, scope) {
      const service = new CardsServiceImpl(ctx.lorebook, ctx.db);
      scope.provide('cards', service);
    },
  });
}

export { CardsServiceImpl, createMinimalPngWithCard } from './cards-service';
export { extractPngTextChunks, writePngTextChunks } from './png-chunks';
export {
  createSheetStore,
  formatSheetForPrompt,
  normalizeSheet,
  type CharacterSheet,
  type CharacterSheetInput,
  type SheetStore,
} from './sheets';
export type {
  CardsService,
  CharacterBook,
  CharacterBookEntry,
  CharacterCardData,
  CharacterCardV3,
  ImportedCardSummary,
  ParsedCardResult,
} from './types';
