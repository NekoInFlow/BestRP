// Grounded in research/ТЕХ_КОРПУС/16_РУССКИЙ_ЯЗЫК.md [Р]
// Note: JS \b ignores Cyrillic; always use Unicode lookbehind/lookahead boundaries.

const B0 = '(?<![\\p{L}\\p{N}_])';
const B1 = '(?![\\p{L}\\p{N}_])';
const ruRegex = (pattern: string) => new RegExp(`${B0}${pattern}${B1}`, 'iu');

export const STATE_CHANGE_RU: readonly RegExp[] = [
  ruRegex('больше не'),
  ruRegex('уже не'),
  ruRegex('никогда (?:больше )?не'),
  ruRegex('переста\\p{L}*'),
  ruRegex('прекрати\\p{L}*'),
  ruRegex('ста(?:л|ла|ло|ли|нет|нови\\p{L}*)'),
  ruRegex('преврати\\p{L}*'),
  ruRegex('раньше'),
  ruRegex('прежде'),
  ruRegex('бывш\\p{L}*'),
  ruRegex('теперь'),
  ruRegex('убит\\p{L}*'),
  ruRegex('погиб\\p{L}*'),
  ruRegex('мёртв\\p{L}*'),
  ruRegex('мертв\\p{L}*'),
  ruRegex('умер\\p{L}*'),
  ruRegex('сгор(?:ел|ела|ело|ели|ев\\p{L}*)'),
  ruRegex('слома\\p{L}*'),
  ruRegex('разрушен\\p{L}*'),
  ruRegex('потеря\\p{L}*'),
  ruRegex('укра\\p{L}*'),
  ruRegex('вылеч\\p{L}*'),
  ruRegex('освобожд\\p{L}*'),
  ruRegex('вступи\\p{L}*'),
  ruRegex('покину\\p{L}*'),
  ruRegex('преда\\p{L}*'),
  ruRegex('переш(?:ёл|ел)'),
];

const NEGATION_PATTERNS: ReadonlyArray<{ key: string; re: RegExp }> = [
  { key: 'больше_не', re: ruRegex('больше не') },
  { key: 'уже_не', re: ruRegex('уже не') },
  { key: 'никогда', re: ruRegex('никогда') },
  { key: 'не', re: ruRegex('не') },
  { key: 'нет', re: ruRegex('нет') },
  { key: 'ни', re: ruRegex('ни') },
  { key: 'без', re: ruRegex('без') },
];

const NUMBER_WORDS: Record<string, string> = {
  ноль: '0',
  нуль: '0',
  один: '1',
  одна: '1',
  одно: '1',
  одну: '1',
  одного: '1',
  два: '2',
  две: '2',
  двух: '2',
  пара: '2',
  пару: '2',
  три: '3',
  трех: '3',
  четыре: '4',
  четырех: '4',
  пять: '5',
  пяти: '5',
  шесть: '6',
  шести: '6',
  семь: '7',
  семи: '7',
  восемь: '8',
  восьми: '8',
  девять: '9',
  девяти: '9',
  десять: '10',
  десяти: '10',
};

const ANTONYM_PAIRS: ReadonlyArray<[RegExp, RegExp]> = [
  [ruRegex('жив\\p{L}*'), ruRegex('(?:убит|мертв|погиб|умер)\\p{L}*')],
  [ruRegex('открыт\\p{L}*'), ruRegex('закрыт\\p{L}*')],
  [ruRegex('друг\\p{L}*'), ruRegex('враг\\p{L}*')],
  [ruRegex('цел\\p{L}*'), ruRegex('(?:слома|разруш)\\p{L}*')],
];

export type FactPairRelation = 'duplicate' | 'state_change' | 'distinct';

export function normalizeRuText(text: string): string {
  return text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stemRuToken(token: string): string {
  // File 16 §2.4 [Р]: 5-letter Russian prefix truncation reaches 0.93 recall@3 (matching pymorphy3)
  if (/^[а-я]+$/i.test(token) && token.length > 5) {
    return token.slice(0, 5);
  }
  return token;
}

export function stemRuForFts(text: string): string {
  const normalized = normalizeRuText(text);
  if (!normalized) return '';
  return normalized.split(' ').map(stemRuToken).join(' ');
}

export function hasStateChangeRu(text: string): boolean {
  return STATE_CHANGE_RU.some((re) => re.test(text));
}

function extractNegations(normalized: string): string[] {
  const hits: string[] = [];
  for (const item of NEGATION_PATTERNS) {
    if (item.re.test(normalized)) {
      hits.push(item.key);
    }
  }
  return hits;
}

function extractNumbers(normalized: string): string[] {
  const nums: string[] = [];
  for (const tok of normalized.split(' ')) {
    if (!tok) continue;
    if (/^\d+$/.test(tok)) {
      nums.push(tok);
    } else if (NUMBER_WORDS[tok]) {
      nums.push(NUMBER_WORDS[tok]!);
    }
  }
  return [...new Set(nums)].sort();
}

function hasAntonymConflict(a: string, b: string): boolean {
  for (const [left, right] of ANTONYM_PAIRS) {
    if ((left.test(a) && right.test(b)) || (right.test(a) && left.test(b))) {
      return true;
    }
  }
  return false;
}

function tokenJaccard(aTokens: string[], bTokens: string[]): number {
  const setA = new Set(aTokens);
  const setB = new Set(bTokens);
  if (setA.size === 0 && setB.size === 0) return 1;
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const tok of setA) {
    if (setB.has(tok)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function sameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((v, idx) => v === b[idx]);
}

/**
 * Classifies two Russian facts using the 3-guard rule from file 16 §3 [Р]:
 * 1) Negation mismatch -> never duplicate (state_change when same topic)
 * 2) Antonym pair conflict -> state_change
 * 3) Number mismatch -> distinct (never duplicate)
 * 4) Stemmed Jaccard >= 0.65 -> duplicate
 */
export function classifyRussianFactPair(textA: string, textB: string): FactPairRelation {
  const normA = normalizeRuText(textA);
  const normB = normalizeRuText(textB);

  const tokensA = normA.split(' ').filter(Boolean).map(stemRuToken);
  const tokensB = normB.split(' ').filter(Boolean).map(stemRuToken);
  const similarity = tokenJaccard(tokensA, tokensB);

  // Guard 1: negation parity
  const negA = extractNegations(normA);
  const negB = extractNegations(normB);
  if (!sameList(negA, negB)) {
    return similarity >= 0.4 ? 'state_change' : 'distinct';
  }

  // Guard 2: explicit antonym pair
  if (hasAntonymConflict(normA, normB)) {
    return similarity >= 0.4 ? 'state_change' : 'distinct';
  }

  // Guard 3: numeric mismatch ("три монеты" != "две монеты")
  const numA = extractNumbers(normA);
  const numB = extractNumbers(normB);
  if (!sameList(numA, numB)) {
    return 'distinct';
  }

  if (similarity >= 0.65) {
    return 'duplicate';
  }

  if (similarity >= 0.4 && (hasStateChangeRu(textA) || hasStateChangeRu(textB))) {
    return 'state_change';
  }

  return 'distinct';
}
