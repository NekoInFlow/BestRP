import { describe, expect, test } from 'bun:test';
import { formatOpeningBlock } from '../src/index';

describe('Стартовая сцена в промпте (09-PLAN 2.2)', () => {
  test('первый ход видит место, время, крючки и первую строку', () => {
    const block = formatOpeningBlock(
      {
        locationId: 'pier',
        clock: { day: 1, hour: 19, minute: 30 },
        presentActorIds: ['maria'],
        hooks: ['Кому доверить ключ?', 'Ночью придёт шхуна без огней.'],
        firstLine: 'Вечерний ветер гонит туман вдоль причала.',
      },
      'Причал',
    );

    expect(block).toContain('Стартовая сцена');
    expect(block).toContain('Причал (pier)');
    expect(block).toContain('19:30');
    expect(block).toContain('1) Кому доверить ключ?');
    expect(block).toContain('2) Ночью придёт шхуна без огней.');
    expect(block).toContain('Вечерний ветер гонит туман вдоль причала.');
  });
});
