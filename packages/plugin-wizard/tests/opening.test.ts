import { describe, expect, test } from 'bun:test';
import { validateWorldState } from '@bestrp/plugin-world';
import { buildOpeningFromBlueprint, buildPresetBlueprint } from '../src/index';

describe('Стартовая сцена из пресета мира (09-PLAN 2.2)', () => {
  test('мир собирается с готовой сценой: место героя, время, крючки из дел и фактов', () => {
    const blueprint = buildPresetBlueprint('noir-port');
    const opening = buildOpeningFromBlueprint(blueprint);

    expect(opening).toBeTruthy();
    expect(opening!.locationId).toBe('pier');
    expect(opening!.clock).toEqual({ day: 1, hour: 19, minute: 30 });
    expect(opening!.presentActorIds).toEqual([]);
    expect(opening!.hooks.length).toBeGreaterThanOrEqual(1);
    expect(opening!.hooks.length).toBeLessThanOrEqual(3);
    expect(opening!.hooks.join(' ')).toContain('Ключ от склада');
    expect(opening!.firstLine).toBe(blueprint.intro);
  });

  test('мир с готовой сценой проходит проверку целиком', () => {
    for (const preset of ['noir-port', 'frontier-citadel', 'orbital-station']) {
      const blueprint = buildPresetBlueprint(preset);
      const opening = buildOpeningFromBlueprint(blueprint);
      const state = opening ? { ...blueprint.worldState, opening } : blueprint.worldState;
      expect(validateWorldState(state)).toEqual([]);
    }
  });

  test('без крючков сцену не выдумываем', () => {
    const blueprint = buildPresetBlueprint('noir-port');
    const naked = {
      ...blueprint,
      intro: '',
      facts: [],
      worldState: { ...blueprint.worldState, quests: {} },
    };
    expect(buildOpeningFromBlueprint(naked)).toBeUndefined();
  });
});
