import type { WorldDeltaEvent, WorldState } from '@bestrp/plugin-world';

export const PORT_CITY_SYSTEM_MAIN = [
  'Ты рассказчик живого мира «Портовый город». Пиши атмосферно, коротко и строго по-русски.',
  'Соблюдай физику мира: нельзя телепортироваться в несвязанные локации или выдумывать предметы.',
  'Верни JSON строго формата {"narration":"...","events":[...]}.',
].join('\n');

export const PORT_CITY_LORE_BEFORE = [
  'Портовый город стоит на северном мысу. Вечерами с залива приходит плотный солёный туман.',
  'Таверна «Три короны» — точка встречи моряков и контрабандистов; хозяйка Мария хранит свои тайны.',
  'Советник Вельд контролирует портовые склады и разыскивает пропавший медный ключ.',
].join('\n');

export const PORT_CITY_CHARACTERS = [
  'Герой (hero) — путник, прибывший вечерним баркасом с медным ключом.',
  'Мария (maria) — проницательная хозяйка таверны «Три короны».',
  'Стражник (guard) — караульный у северных ворот, носит тайное письмо.',
  'Советник Вельд (veld) — влиятельный чиновник порта, держится у складов.',
].join('\n');

export const PORT_CITY_CONTROL_PROMPT =
  'Ответь строго JSON-объектом {"narration": string, "events": WorldDeltaEvent[]} без лишнего текста.';

export function createPortCityWorldState(): WorldState {
  return {
    schemaVersion: 1,
    worldId: 'port-city',
    playerActorId: 'hero',
    clock: { day: 1, hour: 19, minute: 30 },
    locations: {
      pier: {
        id: 'pier',
        name: 'Причал',
        description: 'Сырой деревянный пирс у гавани, фонари раскачиваются на ветру.',
        connections: ['tavern', 'docks'],
      },
      tavern: {
        id: 'tavern',
        name: 'Таверна «Три короны»',
        description: 'Тёплый зал с запахом печёного хлеба, смолы и соли.',
        connections: ['pier', 'gate'],
      },
      docks: {
        id: 'docks',
        name: 'Портовые склады',
        description: 'Тёмные ряды амбаров и ящиков, пахнущих канатом и рыбой.',
        connections: ['pier'],
      },
      gate: {
        id: 'gate',
        name: 'Северные ворота',
        description: 'Каменная арка с караульной будкой и решёткой.',
        connections: ['tavern', 'citadel'],
      },
      citadel: {
        id: 'citadel',
        name: 'Закрытая цитадель',
        description: 'Каменная крепость над гаванью; прямой дороги с причала нет.',
        connections: ['gate'],
      },
    },
    actors: {
      hero: {
        id: 'hero',
        name: 'Герой',
        locationId: 'pier',
        isPlayer: true,
        description: 'Путник, сошедший с вечернего судна.',
        stats: { hp: 20, energy: 10 },
        relationships: { maria: { trust: 5 }, guard: { trust: 0 }, veld: { trust: 0 } },
      },
      maria: {
        id: 'maria',
        name: 'Мария',
        locationId: 'tavern',
        isPlayer: false,
        description: 'Хозяйка таверны «Три короны».',
        stats: { hp: 15 },
        relationships: { hero: { trust: 5 } },
      },
      guard: {
        id: 'guard',
        name: 'Стражник',
        locationId: 'gate',
        isPlayer: false,
        description: 'Караульный у северных ворот.',
        stats: { hp: 25 },
        relationships: { hero: { trust: 0 } },
      },
      veld: {
        id: 'veld',
        name: 'Советник Вельд',
        locationId: 'docks',
        isPlayer: false,
        description: 'Портовый советник, ищущий медный ключ.',
        stats: { hp: 18 },
        relationships: { hero: { trust: -5 } },
      },
    },
    items: {
      copper_key: {
        id: 'copper_key',
        name: 'Медный ключ',
        description: 'Тяжёлый ключ от северного портового склада.',
        holderType: 'actor',
        holderId: 'hero',
      },
      secret_letter: {
        id: 'secret_letter',
        name: 'Запечатанное письмо',
        description: 'Письмо с сургучной печатью у стражника на воротах.',
        holderType: 'actor',
        holderId: 'guard',
      },
    },
    quests: {
      warehouse_key: {
        id: 'warehouse_key',
        name: 'Ключ от склада',
        description: 'Решить, кому доверить медный ключ — Марии или советнику Вельду.',
        status: 'active',
        allowedStatuses: ['active', 'completed', 'failed'],
      },
    },
    opening: {
      locationId: 'pier',
      clock: { day: 1, hour: 19, minute: 30 },
      presentActorIds: [],
      hooks: [
        'Кому доверить медный ключ: Марии или советнику Вельду?',
        'Этой ночью к северному причалу должна подойти шхуна без ходовых огней.',
        'У стражника на воротах лежит запечатанное письмо.',
      ],
      firstLine: PORT_CITY_INTRO_TEXT,
    },
    flags: {
      fog_thick: true,
    },
  };
}

export const PORT_CITY_INTRO_TEXT =
  'Вечерний ветер гонит солёный туман вдоль деревянного причала. В кармане тянет тяжестью медный ключ, а впереди, за полосой фонарей, тёплым жёлтым светом светятся окна таверны «Три короны». Слева темнеют портовые склады.';

export interface DemoTurnProposal {
  readonly narration: string;
  readonly events: WorldDeltaEvent[];
}

/**
 * Deterministic local demo narrator used ONLY when no cloud API key is configured yet.
 * Still feeds every generated event through the exact same LAE Canon Validator (AD-3)!
 */
export function buildDemoTurnProposal(
  action: string,
  state: WorldState,
  diceLine?: string,
): DemoTurnProposal {
  const lower = action.toLowerCase();
  const hero = state.actors[state.playerActorId]!;
  const currentLoc = state.locations[hero.locationId]!;
  const events: WorldDeltaEvent[] = [];
  const parts: string[] = [];

  // Detect movement intent across known locations
  const moveTargets: Array<{ id: string; re: RegExp; arrival: string }> = [
    {
      id: 'tavern',
      re: /таверн|корон|мари/i,
      arrival:
        'Тяжёлая дубовая дверь поддалась со скрипом. В таверне «Три короны» пахло тёплым хлебом и смолой; Мария подняла взгляд от конторской книги и внимательно изучила тебя.',
    },
    {
      id: 'docks',
      re: /склад|амбар|вельд/i,
      arrival:
        'Между тёмными рядами портовых складов скрипели канаты. У высокого амбара стоял советник Вельд в тёмном плаще, бросив на тебя быстрый настороженный взгляд.',
    },
    {
      id: 'gate',
      re: /ворот|страж/i,
      arrival:
        'У каменной арки северных ворот потрескивал факел. Стражник поправил алебарду и смерил тебя взглядом с головы до ног.',
    },
    {
      id: 'pier',
      re: /причал|пирс|гаван/i,
      arrival:
        'Ты вернулся на сырой деревянный причал. Волны глухо бились о сваи, а туман над заливом стал ещё гуще.',
    },
    {
      id: 'citadel',
      re: /цитадел|крепост/i,
      arrival: 'Ты попытался пробраться напрямую к закрытой цитадели над гаванью.',
    },
  ];

  let targetLocId: string | undefined;
  let arrivalText = '';
  for (const t of moveTargets) {
    if (t.re.test(lower) && t.id !== currentLoc.id && /ид|пойд|зайт|войт|проб|верн|направ|отправ|шаг/i.test(lower)) {
      targetLocId = t.id;
      arrivalText = t.arrival;
      break;
    }
  }

  if (targetLocId) {
    events.push({
      kind: 'move_actor',
      actorId: hero.id,
      locationId: targetLocId,
      reason: `Игрок направился в локацию ${targetLocId}`,
    });
    parts.push(arrivalText);
  }

  // Detect giving/handing copper key to Maria or Veld
  if (/отда|переда|кладу|протягив/i.test(lower) && /ключ/i.test(lower)) {
    const recipient = /мари/i.test(lower)
      ? 'maria'
      : /вельд/i.test(lower)
        ? 'veld'
        : /страж/i.test(lower)
          ? 'guard'
          : undefined;
    if (recipient && state.items.copper_key?.holderId === hero.id) {
      events.push({
        kind: 'transfer_item',
        itemId: 'copper_key',
        holderType: 'actor',
        holderId: recipient,
        reason: `Герой передал медный ключ персонажу ${recipient}`,
      });
      events.push({
        kind: 'adjust_relationship',
        sourceActorId: hero.id,
        targetActorId: recipient,
        dimension: 'trust',
        delta: 15,
        reason: 'Доверительная передача ключа',
      });
      if (recipient === 'maria') {
        events.push({
          kind: 'set_quest_status',
          questId: 'warehouse_key',
          status: 'completed',
          reason: 'Ключ доверен Марии',
        });
        parts.push(
          'Мария быстро накрыла медный ключ ладонью и спрятала его под стойкой: «Вовремя. Вельд ищет его со вчерашней бури».',
        );
      } else {
        parts.push('Медный ключ с тихим звоном перешёл в чужие руки, меняя расклад сил в гавани.');
      }
    }
  }

  if (parts.length === 0) {
    parts.push(
      `В локации «${currentLoc.name}» твои слова и действия не остались незамеченными: «${action.trim()}». Воздух гавани стал напряжённее, а время тихо сдвинулось вперёд.`,
    );
  }

  if (diceLine) {
    parts.push(`Судьба вмешалась: ${diceLine}.`);
  }

  events.push({
    kind: 'advance_time',
    minutes: 15,
    reason: 'Прошло 15 минут сцены',
  });

  return { narration: parts.join(' '), events };
}
