import type { WizardPresetSummary, WorldBlueprint } from './types';

interface BuiltinPreset {
  readonly summary: WizardPresetSummary;
  readonly build: () => WorldBlueprint;
}

const PRESETS: readonly BuiltinPreset[] = [
  {
    summary: {
      id: 'noir-port',
      title: 'Портовый город: Ночь контрабандистов',
      genre: 'Морской нуар и интриги',
      tagline: 'Солёный туман, пропавший ключ от склада, тайны таверны «Три короны» и советник Вельд.',
      locationsCount: 5,
      actorsCount: 4,
    },
    build: () => ({
      title: 'Портовый город: Ночь контрабандистов',
      intro:
        'Вечерний ветер гонит солёный туман вдоль деревянного причала. В кармане тянет тяжестью медный ключ, а впереди, за полосой фонарей, тёплым жёлтым светом светятся окна таверны «Три короны». Слева темнеют портовые склады.',
      systemMain:
        'Ты рассказчик нуарного портового мира. Держи атмосферу влажного северного порта, интриг и последствий каждого выбора.',
      worldState: {
        schemaVersion: 1,
        worldId: 'noir-port',
        playerActorId: 'hero',
        clock: { day: 1, hour: 19, minute: 30 },
        locations: {
          pier: { id: 'pier', name: 'Причал', description: 'Сырой пирс у залива.', connections: ['tavern', 'docks'] },
          tavern: { id: 'tavern', name: 'Таверна «Три короны»', description: 'Зал моряков и шёпотов.', connections: ['pier', 'gate'] },
          docks: { id: 'docks', name: 'Портовые склады', description: 'Тёмные ряды амбаров.', connections: ['pier'] },
          gate: { id: 'gate', name: 'Северные ворота', description: 'Каменная арка с караулом.', connections: ['tavern', 'citadel'] },
          citadel: { id: 'citadel', name: 'Закрытая цитадель', description: 'Крепость над гаванью.', connections: ['gate'] },
        },
        actors: {
          hero: { id: 'hero', name: 'Герой', locationId: 'pier', isPlayer: true, description: 'Путник с медным ключом.', stats: { hp: 20, energy: 10 }, relationships: { maria: { trust: 5 }, guard: { trust: 0 }, veld: { trust: -5 } } },
          maria: { id: 'maria', name: 'Мария', locationId: 'tavern', isPlayer: false, description: 'Хозяйка таверны.', stats: { hp: 15 }, relationships: { hero: { trust: 5 } } },
          guard: { id: 'guard', name: 'Стражник', locationId: 'gate', isPlayer: false, description: 'Караульный ворот.', stats: { hp: 25 }, relationships: { hero: { trust: 0 } } },
          veld: { id: 'veld', name: 'Советник Вельд', locationId: 'docks', isPlayer: false, description: 'Чиновник порта.', stats: { hp: 18 }, relationships: { hero: { trust: -5 } } },
        },
        items: {
          copper_key: { id: 'copper_key', name: 'Медный ключ', description: 'Ключ от северного склада.', holderType: 'actor', holderId: 'hero' },
          secret_letter: { id: 'secret_letter', name: 'Запечатанное письмо', description: 'Письмо с сургучной печатью.', holderType: 'actor', holderId: 'guard' },
        },
        quests: {
          warehouse_key: { id: 'warehouse_key', name: 'Ключ от склада', description: 'Решить, кому доверить ключ.', status: 'active', allowedStatuses: ['active', 'completed', 'failed'] },
        },
        flags: { fog_thick: true },
      },
      loreEntries: [
        { id: 'np-port', title: 'Закон гавани', keys: [], content: 'После заката в порту действует комендантский час, но в таверне «Три короны» стража редкий гость.', position: 'before', constant: true, order: 100 },
        { id: 'np-tavern', title: 'Таверна «Три короны»', keys: ['таверна', 'короны'], content: 'Под полом таверны проходит старый контрабандный сток к причалу.', position: 'after', order: 80 },
        { id: 'np-veld', title: 'Советник Вельд', keys: ['вельд', 'советник'], content: 'Вельд подчиняется только губернатору и платит золотом за любые сведения о пропавшем грузе.', position: 'after', order: 75 },
        { id: 'np-cellar', title: 'Тайник Марии', keys: ['погреб', 'тайник'], content: 'Мария хранит списки всех взяток Вельда за дубовой бочкой.', position: 'after', order: 70, viewerFilter: ['maria'] },
      ],
      facts: [
        { content: 'Таверна «Три короны» открыта и принимает моряков', isPublic: true, factType: 'world' },
        { content: 'Мария прячет доказательства против советника Вельда за бочкой и не доверяет ему', isPublic: false, holders: ['maria'], factType: 'character' },
      ],
    }),
  },
  {
    summary: {
      id: 'frontier-citadel',
      title: 'Северный рубеж: Осада перевала',
      genre: 'Тёмное фэнтези и тактика',
      tagline: 'Заснеженная крепость в горах, истощённый гарнизон, лазутчик внутри стен и выбор командира.',
      locationsCount: 4,
      actorsCount: 4,
    },
    build: () => ({
      title: 'Северный рубеж: Осада перевала',
      intro:
        'Метель бьёт в бойницы крепости Каменный Клык. Внизу, в ущелье, горят десятки костров осаждающих. На стене тебя ждёт капитан Гром, а в лазарете шепчутся, что кто-то из гарнизона открыл вчера южную калитку.',
      systemMain:
        'Ты рассказчик сурового тёмного фэнтези. Ресурсы ограничены, холод реален, у каждого защитника крепости свои мотивы.',
      worldState: {
        schemaVersion: 1,
        worldId: 'frontier-citadel',
        playerActorId: 'hero',
        clock: { day: 1, hour: 21, minute: 0 },
        locations: {
          courtyard: { id: 'courtyard', name: 'Внутренний двор', description: 'Заметённый снегом плац с костром.', connections: ['wall', 'infirmary', 'armory'] },
          wall: { id: 'wall', name: 'Северная стена', description: 'Ледяной парапет над ущельем.', connections: ['courtyard'] },
          infirmary: { id: 'infirmary', name: 'Лазарет', description: 'Пахнет травами и дымом.', connections: ['courtyard'] },
          armory: { id: 'armory', name: 'Оружейная башня', description: 'Склад копий и сигнальных факелов.', connections: ['courtyard'] },
        },
        actors: {
          hero: { id: 'hero', name: 'Дозорный', locationId: 'courtyard', isPlayer: true, description: 'Разведчик северного рубежа.', stats: { hp: 25, morale: 15 }, relationships: { grom: { trust: 10 }, alina: { trust: 5 }, scribe: { trust: 0 } } },
          grom: { id: 'grom', name: 'Капитан Гром', locationId: 'wall', isPlayer: false, description: 'Командир гарнизона.', stats: { hp: 30 }, relationships: { hero: { trust: 10 } } },
          alina: { id: 'alina', name: 'Лекарь Алина', locationId: 'infirmary', isPlayer: false, description: 'Хранительница лазарета.', stats: { hp: 16 }, relationships: { hero: { trust: 5 } } },
          scribe: { id: 'scribe', name: 'Писарь Ольгерд', locationId: 'armory', isPlayer: false, description: 'Учётчик припасов и ключей.', stats: { hp: 14 }, relationships: { hero: { trust: 0 } } },
        },
        items: {
          signal_horn: { id: 'signal_horn', name: 'Сигнальный рог', description: 'Рог для вызова подкрепления.', holderType: 'actor', holderId: 'hero' },
          gate_cipher: { id: 'gate_cipher', name: 'Записка с шифром', description: 'Спрятана среди ящиков в оружейной.', holderType: 'location', holderId: 'armory' },
        },
        quests: {
          find_spy: { id: 'find_spy', name: 'Лазутчик в крепости', description: 'Вычислить, кто подал сигнал врагу.', status: 'active', allowedStatuses: ['active', 'completed', 'failed'] },
        },
        flags: { blizzard_active: true },
      },
      loreEntries: [
        { id: 'fc-pass', title: 'Перевал Клыка', keys: [], content: 'Единственная горная дорога в долину перекрыта крепостью Каменный Клык. Подкрепление прибудет не раньше рассвета третьего дня.', position: 'before', constant: true, order: 100 },
        { id: 'fc-grom', title: 'Капитан Гром', keys: ['гром', 'капитан'], content: 'Гром держит оборону уже шестую зиму и ненавидит дезертиров больше самих врагов.', position: 'after', order: 80 },
        { id: 'fc-cipher', title: 'Шифр южной калитки', keys: ['шифр', 'калитка', 'оружейная'], content: 'Запасной ключ от южной калитки числился только за писарем Ольгердом.', position: 'after', order: 75 },
        { id: 'fc-spy', title: 'Долг Ольгерда', keys: ['ольгерд', 'писарь'], content: 'Семья Ольгерда оказалась в плену у осаждающих, и его шантажируют.', position: 'after', order: 70, viewerFilter: ['scribe'] },
      ],
      facts: [
        { content: 'Перевал завален снегом, а у подножия крепости стоят костры осаждающих', isPublic: true, factType: 'world' },
        { content: 'Писарь Ольгерд втайне оставил шифр в оружейной из-за шантажа', isPublic: false, holders: ['scribe'], factType: 'character' },
      ],
    }),
  },
  {
    summary: {
      id: 'orbital-station',
      title: 'Станция «Горизонт-7»',
      genre: 'Камерная научная фантастика',
      tagline: 'Орбитальная лаборатория, обрыв связи с Землёй, утечка кислорода и саботаж среди экипажа.',
      locationsCount: 4,
      actorsCount: 4,
    },
    build: () => ({
      title: 'Станция «Горизонт-7»',
      intro:
        'Аварийный янтарный свет заливает центральный стыковочный узел станции «Горизонт-7». Связь с Землёй оборвалась ровно двенадцать минут назад, а датчики отсека связи показывают ручное отключение антенны.',
      systemMain:
        'Ты рассказчик камерного sci-fi триллера на орбите. Техника логична, кислород и время на счету, у каждого члена экипажа есть свои скрытые инструкции.',
      worldState: {
        schemaVersion: 1,
        worldId: 'orbital-station',
        playerActorId: 'hero',
        clock: { day: 1, hour: 3, minute: 12 },
        locations: {
          hub: { id: 'hub', name: 'Стыковочный узел', description: 'Центральный кольцевой коридор станции.', connections: ['bridge', 'medbay', 'reactor'] },
          bridge: { id: 'bridge', name: 'Отсек связи', description: 'Пульт дальней антенны и чёрные экраны.', connections: ['hub'] },
          medbay: { id: 'medbay', name: 'Медотсек', description: 'Стерильные капсулы и анализатор крови.', connections: ['hub'] },
          reactor: { id: 'reactor', name: 'Реакторный отсек', description: 'Низкий гул охлаждающих турбин.', connections: ['hub'] },
        },
        actors: {
          hero: { id: 'hero', name: 'Бортинженер', locationId: 'hub', isPlayer: true, description: 'Ответственный за жизнеобеспечение.', stats: { hp: 20, oxygen: 100 }, relationships: { kira: { trust: 10 }, viktor: { trust: 0 }, elena: { trust: 5 } } },
          kira: { id: 'kira', name: 'Командир Кира', locationId: 'bridge', isPlayer: false, description: 'Капитан экспедиции.', stats: { hp: 20 }, relationships: { hero: { trust: 10 } } },
          viktor: { id: 'viktor', name: 'Доктор Виктор', locationId: 'medbay', isPlayer: false, description: 'Главный биолог и врач.', stats: { hp: 16 }, relationships: { hero: { trust: 0 } } },
          elena: { id: 'elena', name: 'Техник Елена', locationId: 'reactor', isPlayer: false, description: 'Специалист по реактору.', stats: { hp: 18 }, relationships: { hero: { trust: 5 } } },
        },
        items: {
          diag_pad: { id: 'diag_pad', name: 'Диагностический планшет', description: 'Показывает логи шлюзов и антенны.', holderType: 'actor', holderId: 'hero' },
          override_card: { id: 'override_card', name: 'Карта доступа уровня А', description: 'Находится у командира Киры.', holderType: 'actor', holderId: 'kira' },
        },
        quests: {
          restore_comms: { id: 'restore_comms', name: 'Восстановить связь', description: 'Выяснить, кто отключил антенну, и вернуть сигнал.', status: 'active', allowedStatuses: ['active', 'completed', 'failed'] },
        },
        flags: { comms_online: false },
      },
      loreEntries: [
        { id: 'os-station', title: 'Орбита «Горизонт-7»', keys: [], content: 'Станция находится на высокой орбите и работает в автономном режиме. До следующего грузового окна — 14 дней.', position: 'before', constant: true, order: 100 },
        { id: 'os-antenna', title: 'Дальняя антенна', keys: ['антенна', 'связь', 'отсек'], content: 'Отключить антенну вручную можно только с картой доступа уровня А или через обходной кабель в реакторной.', position: 'after', order: 80 },
        { id: 'os-bio', title: 'Образец К-9', keys: ['образец', 'медотсек', 'виктор'], content: 'В морозильной камере медотсека хранится засекреченный контейнер корпорации.', position: 'after', order: 75 },
        { id: 'os-secret', title: 'Протокол карантина', keys: ['карантин', 'кира'], content: 'Командир Кира получила скрытый приказ изолировать станцию при любой утечке данных об образце К-9.', position: 'after', order: 70, viewerFilter: ['kira'] },
      ],
      facts: [
        { content: 'Дальняя антенна станции «Горизонт-7» была отключена вручную', isPublic: true, factType: 'world' },
        { content: 'Командир Кира сама отключила связь по секретному протоколу корпорации', isPublic: false, holders: ['kira'], factType: 'character' },
      ],
    }),
  },
];

export function listBuiltinPresets(): WizardPresetSummary[] {
  return PRESETS.map((p) => p.summary);
}

export function buildPresetBlueprint(presetId: string): WorldBlueprint {
  const match = PRESETS.find((p) => p.summary.id === presetId) ?? PRESETS[0]!;
  return match.build();
}
