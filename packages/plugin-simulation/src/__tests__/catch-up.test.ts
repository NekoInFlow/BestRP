import { afterEach, describe, expect, test } from 'bun:test';
import { EngineRuntime } from '@bestrp/core';
import { createDbPlugin, type DbService } from '@bestrp/plugin-db';
import { createWorldPlugin, type WorldService, type WorldState } from '@bestrp/plugin-world';
import { createBranchesPlugin } from '@bestrp/plugin-branches';
import { createMemoryPlugin } from '@bestrp/plugin-memory';
import { createContextPlugin } from '@bestrp/plugin-context';
import { createSchedulesPlugin } from '@bestrp/plugin-schedules';
import {
  buildCatchUpLines,
  createSimulationPlugin,
  type OffscreenEvent,
  type SimulationService,
} from '../index';

const runtimes: EngineRuntime[] = [];

function event(overrides: Partial<OffscreenEvent>): OffscreenEvent {
  return {
    id: crypto.randomUUID(),
    atClock: { day: 1, hour: 19, minute: 0 },
    totalMinutes: 0,
    kind: 'movement',
    actorIds: ['maria'],
    visibility: 'report',
    summary: 'Мария прошла к причалу',
    surfacedToPlayer: false,
    ...overrides,
  };
}

describe('Дайджест «пока тебя не было» (видимость Narrative Engine, корпус 11 §3.5)', () => {
  test('скрытые события не попадают никогда', () => {
    const lines = buildCatchUpLines([
      event({ summary: 'видно', visibility: 'direct' }),
      event({ summary: 'СЕКРЕТ', visibility: 'hidden' }),
      event({ summary: 'отчёт', visibility: 'report' }),
    ]);

    const text = lines.join('\n');
    expect(text).toContain('видно');
    expect(text).toContain('отчёт');
    expect(text).not.toContain('СЕКРЕТ');
  });

  test('уже показанное не повторяется', () => {
    const lines = buildCatchUpLines([
      event({ summary: 'старое', surfacedToPlayer: true }),
      event({ summary: 'новое' }),
    ]);

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('новое');
  });

  test('не больше семи строк, самые свежие', () => {
    const chronicle = Array.from({ length: 12 }, (_, i) => event({ summary: `событие ${i + 1}` }));
    const lines = buildCatchUpLines(chronicle);

    expect(lines).toHaveLength(7);
    expect(lines[lines.length - 1]).toContain('событие 12');
  });

  test('в строке видно время события', () => {
    const lines = buildCatchUpLines([event({ atClock: { day: 2, hour: 7, minute: 30 } })]);
    expect(lines[0]).toContain('07:30');
  });
});

describe('Дайджест в живом движке: состояние, отметка «увидел», сохранение', () => {
  afterEach(async () => {
    while (runtimes.length > 0) await runtimes.pop()!.stop();
  });

  test('видимое показывается один раз, скрытое не отмечается и не утекает', async () => {
    const runtime = new EngineRuntime();
    runtimes.push(runtime);
    await runtime.register(createDbPlugin(), { dbPath: ':memory:' });
    await runtime.register(createWorldPlugin());
    await runtime.register(createBranchesPlugin());
    await runtime.register(createMemoryPlugin());
    await runtime.register(createContextPlugin());
    await runtime.register(createSchedulesPlugin());
    await runtime.register(createSimulationPlugin());
    await runtime.start();

    const db = runtime.ctx.reflect.get('db', false) as DbService;
    const world = runtime.ctx.reflect.get('world', false) as WorldService;
    const simulation = runtime.ctx.reflect.get('simulation', false) as SimulationService;

    const story = db.createStory({ title: 'Порт' });
    const main = db.getMainBranch(story.id)!;

    const worldState: WorldState = {
      schemaVersion: 1,
      worldId: 'noir-port',
      playerActorId: 'hero',
      clock: { day: 1, hour: 19, minute: 0 },
      locations: {
        pier: { id: 'pier', name: 'Причал', description: 'Пирс', connections: ['tavern'] },
        tavern: { id: 'tavern', name: 'Таверна', description: 'Зал', connections: ['pier'] },
      },
      actors: {
        hero: { id: 'hero', name: 'Герой', locationId: 'pier', isPlayer: true, description: 'Игрок', stats: { hp: 20 }, relationships: {} },
        maria: { id: 'maria', name: 'Мария', locationId: 'tavern', isPlayer: false, description: 'Хозяйка', stats: { hp: 15 }, relationships: {} },
      },
      items: {},
      quests: {},
      flags: {},
    };
    world.initWorld(story.id, main.id, worldState);

    // Кладём готовую хронику: так тест не зависит от броска кубика.
    db.setPluginData({
      pluginId: 'simulation',
      storyId: story.id,
      branchId: main.id,
      key: 'state',
      seq: 0,
      value: {
        initialized: true,
        profiles: {},
        goals: [],
        rumors: [],
        totalTicksRun: 0,
        chronicle: [
          event({ summary: 'Мария прошла к причалу', visibility: 'report' }),
          event({ summary: 'СЕКРЕТ: письмо спрятано', visibility: 'hidden' }),
          event({ summary: 'Гром встал у ворот', visibility: 'direct' }),
        ],
      },
    });

    const digest = simulation.buildCatchUpDigest(story.id, main.id);
    expect(digest.hasNews).toBe(true);
    expect(digest.count).toBe(2);
    expect(digest.lines.join('\n')).not.toContain('СЕКРЕТ');

    // Отмечается только видимое: два события, скрытое не трогаем.
    expect(simulation.markCatchUpSeen(story.id, main.id)).toBe(2);
    expect(simulation.buildCatchUpDigest(story.id, main.id).hasNews).toBe(false);

    // Повторный вызов ничего не отмечает.
    expect(simulation.markCatchUpSeen(story.id, main.id)).toBe(0);
  });
});
