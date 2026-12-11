import { describe, expect, test } from 'bun:test';
import {
  classifyRussianFactPair,
  hasStateChangeRu,
  stemRuForFts,
} from '../src/russian';

describe('Russian search, morphology and negation guard (file 16 [Р])', () => {
  test('handles all 6 benchmark Russian pairs from file 16 §2.1 accurately', () => {
    // 1. Trailing punctuation -> duplicate
    expect(
      classifyRussianFactPair(
        'Стражник стоит у северных ворот.',
        'Стражник стоит у северных ворот',
      ),
    ).toBe('duplicate');

    // 2. Russian case endings (стражника vs стражнику) -> duplicate
    expect(
      classifyRussianFactPair(
        'Медный ключ остался у стражника',
        'Медный ключ остался стражнику',
      ),
    ).toBe('duplicate');

    // 3. Different quotes («» vs "") -> duplicate
    expect(
      classifyRussianFactPair(
        'Таверна «Три короны» открыта до полуночи',
        'Таверна "Три короны" открыта до полуночи',
      ),
    ).toBe('duplicate');

    // 4. Negation flip (не доверяет vs доверяет) -> MUST NOT be duplicate!
    expect(
      classifyRussianFactPair(
        'Мария не доверяет советнику Вельду',
        'Мария доверяет советнику Вельду',
      ),
    ).toBe('state_change');

    // 5. Number change (три монеты vs две монеты) -> MUST NOT be duplicate!
    expect(
      classifyRussianFactPair(
        'Гром задолжал кузнецу три монеты',
        'Гром задолжал кузнецу две монеты',
      ),
    ).toBe('distinct');

    // 6. Antonym pair (цел vs сломан) -> state_change, NOT duplicate!
    expect(
      classifyRussianFactPair(
        'Клинок Грома цел после боя',
        'Клинок Грома сломан после боя',
      ),
    ).toBe('state_change');
  });

  test('detects all 10 Russian state-change sentences and 0/5 false positives (file 16 §3.3)', () => {
    const mustMatch = [
      'Мария больше не доверяет советнику Вельду',
      'Гром стал врагом Марии',
      'Леонард убит у ворот',
      'Таверна сгорела прошлой ночью',
      'Клинок сломан после боя',
      'Гром перестал пить',
      'Мария теперь живёт в гавани',
      'Леонард покинул орден',
      'Таверна разрушена',
      'Мария никогда больше не вернётся',
    ];

    const mustNotMatch = [
      'Стражник стоит у ворот',
      'Мария доверяет советнику Вельду',
      'Клинок цел после боя',
      'Гром задолжал кузнецу три монеты',
      'Гром не хочет идти на север',
    ];

    for (const phrase of mustMatch) {
      expect(hasStateChangeRu(phrase)).toBe(true);
    }
    for (const phrase of mustNotMatch) {
      expect(hasStateChangeRu(phrase)).toBe(false);
    }
  });

  test('5-letter Russian stemming normalizes case endings and ё->е for FTS5', () => {
    expect(stemRuForFts('Мечами у северных ворот!')).toBe('мечам у север ворот');
    expect(stemRuForFts('Стражнику, возле «Трёх корон»')).toBe('страж возле трех корон');
  });
});
