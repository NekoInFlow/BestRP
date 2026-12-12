import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DbService } from '@bestrp/plugin-db';
import type { LorebookService } from '@bestrp/plugin-lorebook';
import {
  createSheetStore,
  normalizeSheet,
  type CharacterSheet,
  type CharacterSheetInput,
  type SheetStore,
} from './sheets';
import { extractPngTextChunks, writePngTextChunks } from './png-chunks';
import type {
  CardsService,
  CharacterCardData,
  CharacterCardV3,
  ImportCardOptions,
  ImportedCardSummary,
  ParsedCardResult,
} from './types';

export function substituteCardMacros(text: string, charName: string, userName = 'Герой'): string {
  if (!text) return '';
  return text
    .replace(/\{\{\s*char\s*\}\}|<CHAR>/gi, charName)
    .replace(/\{\{\s*user\s*\}\}|<USER>/gi, userName);
}

/** Заглушка базы: сервис умеет разбирать карточки и без хранилища. */
function createNullDb(): DbService {
  const fail = () => {
    throw new Error('Хранилище карточек недоступно: плагин подключён без базы');
  };
  return {
    getPluginData: () => undefined,
    setPluginData: fail,
    appendEvent: fail,
  } as unknown as DbService;
}

const FORBIDDEN_EXTENSION_KEYS = ['regex_scripts', 'scripts', 'js', 'javascript', 'eval'];

function sanitizeText(value: unknown, fieldPath: string, warnings: string[]): string {
  if (typeof value !== 'string') return '';
  let text = value;

  const patterns: Array<{ label: string; re: RegExp }> = [
    { label: '<script>', re: /<script\b[^>]*>[\s\S]*?<\/script>/gi },
    { label: '<iframe>', re: /<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi },
    { label: '<object>', re: /<object\b[^>]*>[\s\S]*?<\/object>/gi },
    { label: 'inline event handler', re: /\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi },
    { label: 'javascript: URI', re: /javascript\s*:/gi },
  ];

  for (const p of patterns) {
    if (p.re.test(text)) {
      warnings.push(`Stripped ${p.label} from ${fieldPath}`);
      text = text.replace(p.re, '');
    }
  }

  return text;
}

function sanitizeExtensions(
  raw: unknown,
  warnings: string[],
): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (FORBIDDEN_EXTENSION_KEYS.includes(key.toLowerCase())) {
      warnings.push(`Stripped executable extension "${key}"`);
      continue;
    }
    clean[key] = val;
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

function normalizeAndSanitizeCard(rawObj: unknown): ParsedCardResult {
  if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
    throw new Error('Character card payload must be a JSON object');
  }

  const warnings: string[] = [];
  const obj = rawObj as Record<string, unknown>;
  const isWrapped = obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data);
  const src = (isWrapped ? obj.data : obj) as Record<string, unknown>;

  const name = sanitizeText(src.name, 'data.name', warnings).trim();
  if (!name) {
    throw new Error('Character card is missing required field "name"');
  }

  const data: CharacterCardData = {
    name,
    description: sanitizeText(src.description, 'data.description', warnings),
    personality: sanitizeText(src.personality, 'data.personality', warnings),
    scenario: sanitizeText(src.scenario, 'data.scenario', warnings),
    first_mes: sanitizeText(src.first_mes, 'data.first_mes', warnings),
    mes_example: sanitizeText(src.mes_example, 'data.mes_example', warnings),
    ...(Array.isArray(src.alternate_greetings)
      ? {
          alternate_greetings: src.alternate_greetings.map((g, idx) =>
            sanitizeText(g, `data.alternate_greetings[${idx}]`, warnings),
          ),
        }
      : {}),
    ...(typeof src.system_prompt === 'string'
      ? { system_prompt: sanitizeText(src.system_prompt, 'data.system_prompt', warnings) }
      : {}),
    ...(typeof src.post_history_instructions === 'string'
      ? {
          post_history_instructions: sanitizeText(
            src.post_history_instructions,
            'data.post_history_instructions',
            warnings,
          ),
        }
      : {}),
    ...(typeof src.creator_notes === 'string'
      ? { creator_notes: sanitizeText(src.creator_notes, 'data.creator_notes', warnings) }
      : {}),
    ...(Array.isArray(src.tags)
      ? { tags: src.tags.filter((t): t is string => typeof t === 'string') }
      : {}),
    ...(typeof src.creator === 'string' ? { creator: src.creator } : {}),
    ...(typeof src.character_version === 'string'
      ? { character_version: src.character_version }
      : {}),
    ...(src.character_book && typeof src.character_book === 'object'
      ? {
          character_book: {
            ...(typeof (src.character_book as Record<string, unknown>).name === 'string'
              ? { name: (src.character_book as Record<string, unknown>).name as string }
              : {}),
            ...(typeof (src.character_book as Record<string, unknown>).description === 'string'
              ? {
                  description: sanitizeText(
                    (src.character_book as Record<string, unknown>).description,
                    'data.character_book.description',
                    warnings,
                  ),
                }
              : {}),
            entries: Array.isArray((src.character_book as Record<string, unknown>).entries)
              ? ((src.character_book as Record<string, unknown>).entries as Record<string, unknown>[]).map(
                  (e, idx) => ({
                    ...(e.id !== undefined ? { id: e.id as string | number } : {}),
                    keys: Array.isArray(e.keys)
                      ? e.keys.filter((k): k is string => typeof k === 'string')
                      : [],
                    ...(Array.isArray(e.secondary_keys)
                      ? {
                          secondary_keys: e.secondary_keys.filter(
                            (k): k is string => typeof k === 'string',
                          ),
                        }
                      : {}),
                    content: sanitizeText(
                      e.content,
                      `data.character_book.entries[${idx}].content`,
                      warnings,
                    ),
                    ...(typeof e.enabled === 'boolean' ? { enabled: e.enabled } : {}),
                    ...(typeof e.insertion_order === 'number'
                      ? { insertion_order: e.insertion_order }
                      : {}),
                    ...(typeof e.constant === 'boolean' ? { constant: e.constant } : {}),
                    ...(typeof e.position === 'string' ? { position: e.position } : {}),
                    ...(typeof e.name === 'string' ? { name: e.name } : {}),
                    ...(typeof e.comment === 'string' ? { comment: e.comment } : {}),
                  }),
                )
              : [],
          },
        }
      : {}),
    ...(sanitizeExtensions(src.extensions, warnings)
      ? { extensions: sanitizeExtensions(src.extensions, warnings) }
      : {}),
  };

  const spec = obj.spec === 'chara_card_v2' ? 'chara_card_v2' : 'chara_card_v3';
  const spec_version =
    typeof obj.spec_version === 'string' ? obj.spec_version : spec === 'chara_card_v3' ? '3.0' : '2.0';

  return {
    card: { spec, spec_version, data },
    warnings,
  };
}

export function createMinimalPngWithCard(card: CharacterCardV3): Uint8Array {
  const b64 = Buffer.from(JSON.stringify(card), 'utf8').toString('base64');
  const key = card.spec === 'chara_card_v3' ? 'ccv3' : 'chara';
  return writePngTextChunks(undefined, { [key]: b64 });
}

function slugifyActorId(name: string): string {
  const ascii = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return ascii.length >= 2 ? ascii.slice(0, 32) : `char_${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * Character Card v2 / CCv3 importer & exporter (file 31 [З], Tests #1 & #8).
 */
export class CardsServiceImpl implements CardsService {
  private readonly sheets: SheetStore;

  constructor(
    private readonly lorebook: LorebookService,
    db?: DbService,
  ) {
    this.sheets = db ? createSheetStore(db) : createSheetStore(createNullDb());
  }

  listSheets(storyId: string, branchId: string): CharacterSheet[] {
    return this.sheets.list(storyId, branchId);
  }

  saveSheet(storyId: string, branchId: string, sheet: CharacterSheetInput): CharacterSheet {
    if (!sheet.actorId || !sheet.name) {
      throw new Error('Карточке нужны actorId и имя');
    }
    return this.sheets.upsert(storyId, branchId, normalizeSheet(sheet));
  }

  removeSheet(storyId: string, branchId: string, actorId: string): boolean {
    return this.sheets.remove(storyId, branchId, actorId);
  }

  sheetPromptLines(storyId: string, branchId: string, actorIds: readonly string[]): string[] {
    return this.sheets.promptLines(storyId, branchId, actorIds);
  }

  parseJson(rawJson: string): ParsedCardResult {
    const parsed = JSON.parse(rawJson) as unknown;
    return normalizeAndSanitizeCard(parsed);
  }

  parsePng(bytes: Uint8Array): ParsedCardResult {
    const chunks = extractPngTextChunks(bytes);
    const encoded = chunks.ccv3 ?? chunks.chara;
    if (!encoded) {
      throw new Error('PNG file contains neither "ccv3" nor "chara" character card chunk');
    }
    const decodedJson = Buffer.from(encoded, 'base64').toString('utf8');
    return this.parseJson(decodedJson);
  }

  exportJson(card: CharacterCardV3): string {
    return JSON.stringify(card, null, 2);
  }

  exportPng(card: CharacterCardV3, basePng?: Uint8Array): Uint8Array {
    const b64 = Buffer.from(JSON.stringify(card), 'utf8').toString('base64');
    const key = card.spec === 'chara_card_v3' ? 'ccv3' : 'chara';
    return writePngTextChunks(basePng, { [key]: b64 });
  }

  substituteMacros(text: string, charName: string, userName = 'Герой'): string {
    return substituteCardMacros(text, charName, userName);
  }

  importIntoStory(
    storyId: string,
    branchId: string,
    card: CharacterCardV3,
    options: ImportCardOptions = {},
  ): ImportedCardSummary {
    const userName = options.userName?.trim() || 'Герой';
    const charName = card.data.name;
    const entries = card.data.character_book?.entries ?? [];
    let importedCount = 0;

    for (let i = 0; i < entries.length; i++) {
      const e = entries[i]!;
      if (!e.content.trim()) continue;
      this.lorebook.upsertEntry(storyId, branchId, {
        id: e.id !== undefined ? `card_${String(e.id)}` : `card_lore_${i}_${crypto.randomUUID().slice(0, 6)}`,
        title: e.name ?? e.comment ?? `${charName} #${i + 1}`,
        keys: [...e.keys],
        secondaryKeys: e.secondary_keys ? [...e.secondary_keys] : undefined,
        content: substituteCardMacros(e.content, charName, userName),
        position: e.position === 'before_char' ? 'before' : 'after',
        constant: Boolean(e.constant),
        enabled: e.enabled !== false,
        order: e.insertion_order ?? 50,
      });
      importedCount++;
    }

    let portraitAssetPath: string | undefined;
    if (options.portraitPngBytes && options.portraitPngBytes.length > 0 && options.assetsDir) {
      mkdirSync(options.assetsDir, { recursive: true });
      const safeName = `${crypto.randomUUID()}.png`;
      const fullPath = join(options.assetsDir, safeName);
      writeFileSync(fullPath, options.portraitPngBytes);
      portraitAssetPath = safeName;
    }

    return {
      actorId: slugifyActorId(charName),
      name: charName,
      description: substituteCardMacros(
        [card.data.description, card.data.personality].filter(Boolean).join('\n'),
        charName,
        userName,
      ),
      greeting: substituteCardMacros(card.data.first_mes, charName, userName),
      mesExample: substituteCardMacros(card.data.mes_example, charName, userName),
      alternateGreetings: (card.data.alternate_greetings ?? []).map((g) =>
        substituteCardMacros(g, charName, userName),
      ),
      lorebookEntriesImported: importedCount,
      ...(portraitAssetPath ? { portraitAssetPath } : {}),
    };
  }
}
