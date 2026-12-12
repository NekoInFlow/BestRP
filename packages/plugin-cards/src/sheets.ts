import type { DbService } from '@bestrp/plugin-db';

/**
 * Карточка жителя (09-PLAN 3.1) — набор отдельных блоков, а не «простыня» текста.
 *
 * Блоки лежат по отдельности, чтобы в промпт уходило только нужное:
 * внешность не нужна в диалоге, а манера речи и цель — нужны.
 *
 * `secret` хранится, но НИКОГДА не попадает в промпт: тайна должна всплывать
 * через события и факты (AD-6), а не подсказываться модели на блюдечке.
 */
export interface CharacterSheet {
  readonly actorId: string;
  readonly name: string;
  readonly appearance: string;
  readonly character: string;
  readonly speechTags: string[];
  readonly speechExamples: string[];
  readonly goal: string;
  readonly fear: string;
  readonly secret: string;
  readonly updatedAt: number;
}

export type CharacterSheetInput = Partial<Omit<CharacterSheet, 'updatedAt'>> &
  Pick<CharacterSheet, 'actorId' | 'name'>;

const PLUGIN_ID = 'cards';
const SHEETS_KEY = 'sheets';

const MAX_LINE = 600;
const MAX_LIST_ITEMS = 3;

function clean(text: string | undefined, max = MAX_LINE): string {
  return (text ?? '').trim().slice(0, max);
}

function cleanList(values: readonly string[] | undefined): string[] {
  const out: string[] = [];
  for (const value of values ?? []) {
    const text = value.trim();
    if (text.length === 0 || out.includes(text)) continue;
    if (out.length >= MAX_LIST_ITEMS) break;
    out.push(text.slice(0, 200));
  }
  return out;
}

/** Приводит карточку к безопасному виду: длинные строки режутся, списки — не больше трёх. */
export function normalizeSheet(input: CharacterSheetInput): CharacterSheet {
  return {
    actorId: input.actorId,
    name: clean(input.name, 120),
    appearance: clean(input.appearance),
    character: clean(input.character),
    speechTags: cleanList(input.speechTags),
    speechExamples: cleanList(input.speechExamples),
    goal: clean(input.goal),
    fear: clean(input.fear),
    secret: clean(input.secret),
    updatedAt: Date.now(),
  };
}

/**
 * Строки для промпта: только то, что помогает голосу и поведению.
 * Секрет, внешность и «просто характер» остаются за кадром — их место в тексте сцены.
 */
export function formatSheetForPrompt(sheet: CharacterSheet): string[] {
  const lines: string[] = [];
  const parts: string[] = [];
  if (sheet.speechTags.length > 0) parts.push(`манера речи: ${sheet.speechTags.join(', ')}`);
  if (sheet.goal) parts.push(`цель в сцене: ${sheet.goal}`);
  if (sheet.fear) parts.push(`боится: ${sheet.fear}`);
  if (parts.length > 0) lines.push(`${sheet.name} (${sheet.actorId}) — ${parts.join('; ')}.`);

  for (const example of sheet.speechExamples) {
    lines.push(`${sheet.name} говорит так: «${example}»`);
  }
  return lines;
}

export interface SheetStore {
  list(storyId: string, branchId: string): CharacterSheet[];
  upsert(storyId: string, branchId: string, sheet: CharacterSheet): CharacterSheet;
  remove(storyId: string, branchId: string, actorId: string): boolean;
  promptLines(storyId: string, branchId: string, actorIds: readonly string[]): string[];
}

/** Хранилище карточек: те же ящики плагинов, что у лорбука, — ветки не пересекаются. */
export function createSheetStore(db: DbService): SheetStore {
  const list = (storyId: string, branchId: string): CharacterSheet[] => {
    const stored = db.getPluginData<CharacterSheet[]>(PLUGIN_ID, storyId, branchId, SHEETS_KEY);
    return Array.isArray(stored) ? stored : [];
  };

  const upsert = (storyId: string, branchId: string, sheet: CharacterSheet): CharacterSheet => {
    const next = list(storyId, branchId).filter((s) => s.actorId !== sheet.actorId);
    next.push(sheet);
    const event = db.appendEvent({
      storyId,
      branchId,
      kind: 'cards.sheet_saved',
      payload: { actorId: sheet.actorId, name: sheet.name },
    });
    db.setPluginData({
      pluginId: PLUGIN_ID,
      storyId,
      branchId,
      key: SHEETS_KEY,
      value: next,
      seq: event.seq,
    });
    return sheet;
  };

  const remove = (storyId: string, branchId: string, actorId: string): boolean => {
    const current = list(storyId, branchId);
    const next = current.filter((s) => s.actorId !== actorId);
    if (next.length === current.length) return false;
    const event = db.appendEvent({
      storyId,
      branchId,
      kind: 'cards.sheet_removed',
      payload: { actorId },
    });
    db.setPluginData({
      pluginId: PLUGIN_ID,
      storyId,
      branchId,
      key: SHEETS_KEY,
      value: next,
      seq: event.seq,
    });
    return true;
  };

  const promptLines = (storyId: string, branchId: string, actorIds: readonly string[]): string[] => {
    const wanted = new Set(actorIds);
    return list(storyId, branchId)
      .filter((sheet) => wanted.has(sheet.actorId))
      .flatMap((sheet) => formatSheetForPrompt(sheet));
  };

  return { list, upsert, remove, promptLines };
}
