export interface CharacterBookEntry {
  readonly id?: string | number;
  readonly keys: readonly string[];
  readonly secondary_keys?: readonly string[];
  readonly content: string;
  readonly enabled?: boolean;
  readonly insertion_order?: number;
  readonly constant?: boolean;
  readonly position?: 'before_char' | 'after_char' | string;
  readonly name?: string;
  readonly comment?: string;
}

export interface CharacterBook {
  readonly name?: string;
  readonly description?: string;
  readonly entries: readonly CharacterBookEntry[];
}

export interface CharacterCardData {
  readonly name: string;
  readonly description: string;
  readonly personality: string;
  readonly scenario: string;
  readonly first_mes: string;
  readonly mes_example: string;
  readonly alternate_greetings?: readonly string[];
  readonly system_prompt?: string;
  readonly post_history_instructions?: string;
  readonly creator_notes?: string;
  readonly tags?: readonly string[];
  readonly creator?: string;
  readonly character_version?: string;
  readonly character_book?: CharacterBook;
  readonly extensions?: Record<string, unknown>;
}

export interface CharacterCardV3 {
  readonly spec: 'chara_card_v3' | 'chara_card_v2';
  readonly spec_version: string;
  readonly data: CharacterCardData;
}

export interface ParsedCardResult {
  readonly card: CharacterCardV3;
  readonly warnings: string[];
}

export interface ImportedCardSummary {
  readonly actorId: string;
  readonly name: string;
  readonly description: string;
  readonly greeting: string;
  readonly mesExample: string;
  readonly alternateGreetings: readonly string[];
  readonly lorebookEntriesImported: number;
  readonly portraitAssetPath?: string;
}

export interface ImportCardOptions {
  readonly userName?: string;
  readonly portraitPngBytes?: Uint8Array;
  readonly assetsDir?: string;
}

export interface CardsService {
  /** Карточки жителей (09-PLAN 3.1): блоки, отдельно от импорта чужих карточек. */
  listSheets(storyId: string, branchId: string): import('./sheets').CharacterSheet[];
  saveSheet(
    storyId: string,
    branchId: string,
    sheet: import('./sheets').CharacterSheetInput,
  ): import('./sheets').CharacterSheet;
  removeSheet(storyId: string, branchId: string, actorId: string): boolean;
  sheetPromptLines(storyId: string, branchId: string, actorIds: readonly string[]): string[];

  parseJson(rawJson: string): ParsedCardResult;
  parsePng(bytes: Uint8Array): ParsedCardResult;
  exportJson(card: CharacterCardV3): string;
  exportPng(card: CharacterCardV3, basePng?: Uint8Array): Uint8Array;
  substituteMacros(text: string, charName: string, userName?: string): string;
  importIntoStory(
    storyId: string,
    branchId: string,
    card: CharacterCardV3,
    options?: ImportCardOptions,
  ): ImportedCardSummary;
}
