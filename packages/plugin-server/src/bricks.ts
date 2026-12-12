import type { WorldState } from '@bestrp/plugin-world';

/**
 * «Кирпичи» — готовые куски мира (09-PLAN 2.6): место, житель, тайна, закон.
 *
 * Ничего не выдумываем: содержание взято из уже существующих миров проекта
 * (портовый город, северный рубеж) и переписано в короткие готовые куски.
 * Кирпич — это не новая механика, а тот же `add_location` / `add_actor` / факт / закон.
 */
export type BrickKind = 'place' | 'person' | 'secret' | 'law';

export interface Brick {
  readonly id: string;
  readonly kind: BrickKind;
  readonly title: string;
  readonly summary: string;
}

export const BRICK_KIND_LABELS: Record<BrickKind, string> = {
  place: 'Место',
  person: 'Житель',
  secret: 'Тайна',
  law: 'Закон',
};

export const BRICKS: readonly Brick[] = [
  {
    id: 'fish_market',
    kind: 'place',
    title: 'Рыбный рынок',
    summary: 'Утренние ряды, крики торговок, лёд и чешуя на досках.',
  },
  {
    id: 'lighthouse',
    kind: 'place',
    title: 'Портовый маяк',
    summary: 'Каменная башня на мысу; ночью огонь виден с любого причала.',
  },
  {
    id: 'old_forge',
    kind: 'place',
    title: 'Старая кузня',
    summary: 'Уголь, копоть и запах раскалённого железа.',
  },
  {
    id: 'old_fisher',
    kind: 'person',
    title: 'Старый рыбак Тим',
    summary: 'Знает каждую отмель и не любит чужих вопросов.',
  },
  {
    id: 'market_woman',
    kind: 'person',
    title: 'Торговка Ада',
    summary: 'Считает всё: улов, долги и чужие взгляды.',
  },
  {
    id: 'clerk_klaus',
    kind: 'person',
    title: 'Писарь Клаус',
    summary: 'Переписывает корабельные бумаги и продаёт молчание.',
  },
  {
    id: 'night_boxes',
    kind: 'secret',
    title: 'Ящики без клейма',
    summary: 'Ночью через старый сток под таверной выносят ящики без клейма.',
  },
  {
    id: 'guards_toll',
    kind: 'secret',
    title: 'Плата стражнику',
    summary: 'Стражник у северных ворот берёт плату с контрабандистов.',
  },
  {
    id: 'no_magic',
    kind: 'law',
    title: 'Магии нет',
    summary: 'Магии в этом мире нет: любое колдовство — обман или безумие.',
  },
  {
    id: 'no_weapons_in_citadel',
    kind: 'law',
    title: 'Без оружия в цитадель',
    summary: 'В цитадель не проносят оружие: стража обыскивает каждого.',
  },
];

export function listBricks(): Brick[] {
  return [...BRICKS];
}

export function getBrick(brickId: string): Brick | undefined {
  return BRICKS.find((b) => b.id === brickId);
}

export interface BrickApplication {
  readonly events: unknown[];
  readonly fact?: { readonly content: string; readonly isPublic: boolean };
  readonly law?: { readonly content: string };
}

/** Свободный внутренний ID: если такой уже есть — добавляем номер. */
function uniqueId(base: string, taken: readonly string[]): string {
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}_${n}`)) n += 1;
  return `${base}_${n}`;
}

/**
 * Превращает кирпич в обычные события мира с учётом того, что уже есть в истории.
 * Места прикрепляются к тому, где стоит герой; жители селятся рядом с ним.
 */
export function buildBrickApplication(brickId: string, state: WorldState): BrickApplication | null {
  const brick = getBrick(brickId);
  if (!brick) return null;

  const hero = state.actors[state.playerActorId];
  const anchor = hero?.locationId ?? Object.keys(state.locations)[0] ?? '';

  switch (brick.kind) {
    case 'place': {
      const locationId = uniqueId(brick.id, Object.keys(state.locations));
      return {
        events: [
          {
            kind: 'add_location',
            locationId,
            name: brick.title,
            description: brick.summary,
            ...(anchor ? { connections: [anchor] } : {}),
            reason: `Готовый кусок мира: ${brick.title}`,
          },
        ],
      };
    }
    case 'person': {
      const actorId = uniqueId(brick.id, Object.keys(state.actors));
      if (!anchor) return null;
      return {
        events: [
          {
            kind: 'add_actor',
            actorId,
            name: brick.title,
            locationId: anchor,
            description: brick.summary,
            reason: `Готовый кусок мира: ${brick.title}`,
          },
        ],
      };
    }
    case 'secret':
      return { events: [], fact: { content: brick.summary, isPublic: false } };
    case 'law':
      return { events: [], law: { content: brick.summary } };
    default:
      return null;
  }
}
