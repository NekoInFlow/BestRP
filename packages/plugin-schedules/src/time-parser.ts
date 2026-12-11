import type { WorldClock } from '@bestrp/plugin-world';
import type { ParsedTime, TimeDictionary } from './types';

/**
 * Data-driven time dictionary (grounded in corpus 19_РАЗБОР_CHASM_ДЕЙСТВИЯ.md §3.3 [О]).
 * Time vocabulary lives as data rather than hardcoded English literals so Russian phrases
 * like "через час", "завтра утром", "вечером", "в 7 вечера" parse reliably.
 */
export const DEFAULT_TIME_DICTIONARY: TimeDictionary = {
  nowKeywords: ['сейчас', 'прямо сейчас', 'немедленно', 'сразу', 'now', 'right now', 'immediately'],
  relativePrefixes: ['через ', 'спустя ', 'in '],
  tomorrowPrefixes: ['завтра ', 'назавтра ', 'tomorrow '],
  namedHours: {
    // Russian
    рассвет: 6,
    'на рассвете': 6,
    утро: 8,
    утром: 8,
    'этим утром': 8,
    полдень: 12,
    'в полдень': 12,
    день: 14,
    днем: 14,
    'после обеда': 14,
    закат: 18,
    'на закате': 18,
    сумерки: 18.5,
    вечер: 19,
    вечером: 19,
    'этим вечером': 19,
    ночь: 23,
    ночью: 23,
    полночь: 0,
    'в полночь': 0,
    // English
    dawn: 6,
    sunrise: 6,
    morning: 8,
    'this morning': 8,
    noon: 12,
    midday: 12,
    afternoon: 14,
    'this afternoon': 14,
    dusk: 18,
    sunset: 18,
    evening: 19,
    'this evening': 19,
    tonight: 19,
    night: 23,
    midnight: 0,
  },
  numberWords: {
    один: 1,
    одна: 1,
    одну: 1,
    два: 2,
    две: 2,
    три: 3,
    четыре: 4,
    пять: 5,
    шесть: 6,
    семь: 7,
    восемь: 8,
    девять: 9,
    десять: 10,
    двенадцать: 12,
    полтора: 1.5,
    a: 1,
    an: 1,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    twelve: 12,
  },
  hourUnits: ['ч', 'час', 'часа', 'часов', 'h', 'hr', 'hrs', 'hour', 'hours'],
  minuteUnits: ['м', 'мин', 'минута', 'минуту', 'минуты', 'минут', 'min', 'mins', 'minute', 'minutes'],
  halfHourWords: ['полчаса', 'пол часа', 'half an hour', 'half hour'],
};

const MINUTES_PER_DAY = 24 * 60;

export function clockToTotalMinutes(clock: WorldClock): number {
  const safeDay = Math.max(1, Math.floor(clock.day));
  const safeHour = Math.max(0, Math.min(23, Math.floor(clock.hour)));
  const safeMinute = Math.max(0, Math.min(59, Math.floor(clock.minute)));
  return (safeDay - 1) * MINUTES_PER_DAY + safeHour * 60 + safeMinute;
}

export function totalMinutesToClock(totalMinutes: number): WorldClock {
  const clamped = Math.max(0, Math.round(totalMinutes));
  const dayOffset = Math.floor(clamped / MINUTES_PER_DAY);
  const rem = clamped % MINUTES_PER_DAY;
  return {
    day: 1 + dayOffset,
    hour: Math.floor(rem / 60),
    minute: rem % 60,
  };
}

function normalizeTimeText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/\s+/g, ' ');
}

function nextOccurrence(now: WorldClock, targetHourFloat: number, forceTomorrow: boolean): number {
  const nowTotal = clockToTotalMinutes(now);
  const targetMinutesOfDay = Math.round(targetHourFloat * 60) % MINUTES_PER_DAY;
  const currentDayStart = (Math.max(1, Math.floor(now.day)) - 1) * MINUTES_PER_DAY;
  let candidate = currentDayStart + targetMinutesOfDay;

  if (forceTomorrow) {
    return currentDayStart + MINUTES_PER_DAY + targetMinutesOfDay;
  }

  // Right-now guard (corpus 19 §3.2): if the specified clock time is within 5 minutes of "now",
  // treat it as immediate rather than rolling 24h into tomorrow.
  if (Math.abs(candidate - nowTotal) <= 5) {
    return nowTotal;
  }

  if (candidate <= nowTotal) {
    candidate += MINUTES_PER_DAY;
  }
  return candidate;
}

function parseRelativeDuration(rest: string, dict: TimeDictionary): number | null {
  const cleaned = rest.trim();
  for (const half of dict.halfHourWords) {
    if (cleaned === half) return 30;
  }

  // Single unit word without number: "через час" / "через минуту"
  if (dict.hourUnits.includes(cleaned)) return 60;
  if (dict.minuteUnits.includes(cleaned)) return 1;

  const tokens = cleaned.split(' ');
  if (tokens.length >= 2) {
    const first = tokens[0]!;
    const unit = tokens[1]!;
    const num = /^\d+(?:[.,]\d+)?$/.test(first)
      ? Number(first.replace(',', '.'))
      : dict.numberWords[first];
    if (typeof num === 'number' && Number.isFinite(num) && num > 0) {
      if (dict.hourUnits.includes(unit)) return Math.round(num * 60);
      if (dict.minuteUnits.includes(unit)) return Math.round(num);
    }
  }

  return null;
}

function parseExplicitClock(text: string): number | null {
  // Strip Russian leading "в " or "к " (e.g. "в 15:00", "в 7 вечера", "к 8 утра")
  const stripped = text.replace(/^(?:в|к|at)\s+/, '').trim();

  // 12h English format: "3pm", "3:30 pm", "12:15am"
  const ampm = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/.exec(stripped);
  if (ampm) {
    let hour = Number(ampm[1]);
    const minute = ampm[2] ? Number(ampm[2]) : 0;
    const meridiem = ampm[3]!;
    if (hour < 1 || hour > 12 || minute > 59) return null;
    if (meridiem === 'am') {
      hour = hour === 12 ? 0 : hour;
    } else {
      hour = hour === 12 ? 12 : hour + 12;
    }
    return hour + minute / 60;
  }

  // Russian meridiem format: "7 вечера", "7:30 утра", "3 часа ночи", "2 дня"
  const ruMeridiem = /^(\d{1,2})(?::(\d{2}))?(?:\s+час(?:а|ов)?)?\s+(утра|дня|вечера|ночи)$/.exec(stripped);
  if (ruMeridiem) {
    let hour = Number(ruMeridiem[1]);
    const minute = ruMeridiem[2] ? Number(ruMeridiem[2]) : 0;
    const period = ruMeridiem[3]!;
    if (hour < 0 || hour > 23 || minute > 59) return null;
    if ((period === 'дня' || period === 'вечера') && hour >= 1 && hour < 12) {
      hour += 12;
    } else if (period === 'ночи' && hour === 12) {
      hour = 0;
    }
    return hour + minute / 60;
  }

  // 24h format: "15:00", "08:30", "9:05"
  const h24 = /^(\d{1,2}):(\d{2})$/.exec(stripped);
  if (h24) {
    const hour = Number(h24[1]);
    const minute = Number(h24[2]);
    if (hour < 0 || hour > 23 || minute > 59) return null;
    return hour + minute / 60;
  }

  // Bare Russian hour with "час(а/ов)": "в 3 часа", "19 часов"
  const bareRuHour = /^(\d{1,2})\s+час(?:а|ов)?$/.exec(stripped);
  if (bareRuHour) {
    const hour = Number(bareRuHour[1]);
    if (hour < 0 || hour > 23) return null;
    return hour;
  }

  return null;
}

export function parseWhen(
  rawText: string,
  now: WorldClock,
  customDict?: Partial<TimeDictionary>,
): ParsedTime | null {
  const dict: TimeDictionary = {
    ...DEFAULT_TIME_DICTIONARY,
    ...customDict,
    namedHours: { ...DEFAULT_TIME_DICTIONARY.namedHours, ...(customDict?.namedHours ?? {}) },
    numberWords: { ...DEFAULT_TIME_DICTIONARY.numberWords, ...(customDict?.numberWords ?? {}) },
  };

  const text = normalizeTimeText(rawText);
  if (!text) return null;

  const nowTotal = clockToTotalMinutes(now);

  // 1. Immediate keywords
  if (dict.nowKeywords.includes(text)) {
    return { clock: totalMinutesToClock(nowTotal), totalMinutes: nowTotal, matchedRule: 'now' };
  }

  // 2. Relative duration ("через 2 часа", "in an hour", "через полчаса")
  for (const prefix of dict.relativePrefixes) {
    if (text.startsWith(prefix)) {
      const rest = text.slice(prefix.length).trim();
      const mins = parseRelativeDuration(rest, dict);
      if (mins !== null) {
        const target = nowTotal + mins;
        return {
          clock: totalMinutesToClock(target),
          totalMinutes: target,
          matchedRule: 'relative',
        };
      }
    }
  }

  // 3. Bare "завтра" / "tomorrow"
  if (text === 'завтра' || text === 'tomorrow') {
    const target = nextOccurrence(now, 9, true);
    return { clock: totalMinutesToClock(target), totalMinutes: target, matchedRule: 'tomorrow_default' };
  }

  // 4. Tomorrow prefix + named/clock time
  let forceTomorrow = false;
  let body = text;
  for (const prefix of dict.tomorrowPrefixes) {
    if (body.startsWith(prefix)) {
      forceTomorrow = true;
      body = body.slice(prefix.length).trim();
      break;
    }
  }

  // 5. Named moment ("утром", "вечером", "в полночь", "tonight")
  const named = dict.namedHours[body];
  if (typeof named === 'number') {
    const target = nextOccurrence(now, named, forceTomorrow);
    return {
      clock: totalMinutesToClock(target),
      totalMinutes: target,
      matchedRule: forceTomorrow ? 'tomorrow_named' : 'named',
    };
  }

  // 6. Explicit clock ("15:00", "3:00PM", "в 7 вечера")
  const explicitHour = parseExplicitClock(body);
  if (explicitHour !== null) {
    const target = nextOccurrence(now, explicitHour, forceTomorrow);
    return {
      clock: totalMinutesToClock(target),
      totalMinutes: target,
      matchedRule: forceTomorrow ? 'tomorrow_clock' : 'clock',
    };
  }

  return null;
}
