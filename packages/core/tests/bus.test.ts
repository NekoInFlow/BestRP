import { describe, expect, test } from 'bun:test';
import { CoreBus } from '../src/bus';

describe('CoreBus — shared events and async hook pipeline', () => {
  test('delivers events with full metadata envelope to sibling listeners', async () => {
    const bus = new CoreBus();
    const received: Array<{ type: string; source: string; branchId?: string; value: number }> = [];

    bus.on<{ value: number }>(
      'dice.rolled',
      (env) => {
        received.push({
          type: env.type,
          source: env.source,
          branchId: env.branchId,
          value: env.payload.value,
        });
      },
      'plugin-listener',
    );

    await bus.emit({
      type: 'dice.rolled',
      source: 'plugin-dice',
      storyId: 'story-1',
      branchId: 'branch-main',
      payload: { value: 17 },
    });

    expect(received).toEqual([
      { type: 'dice.rolled', source: 'plugin-dice', branchId: 'branch-main', value: 17 },
    ]);
  });

  test('isolates listener errors so other sibling listeners still run', async () => {
    const errors: Array<{ owner: string; message: string }> = [];
    const bus = new CoreBus({
      onError: (owner, err) => errors.push({ owner, message: err.message }),
    });
    const calls: string[] = [];

    bus.on('world.tick', () => {
      throw new Error('broken listener');
    }, 'plugin-bad');

    bus.on('world.tick', () => {
      calls.push('good-ran');
    }, 'plugin-good');

    await bus.emit({ type: 'world.tick', source: 'plugin-clock', payload: {} });

    expect(calls).toEqual(['good-ran']);
    expect(errors).toEqual([{ owner: 'plugin-bad', message: 'broken listener' }]);
  });

  test('runs async hooks in priority order and passes transformed payload forward', async () => {
    const bus = new CoreBus();
    const order: string[] = [];

    bus.tap<{ text: string }>('turn:before_prompt', {
      owner: 'plugin-late',
      priority: 200,
      handler: async (payload) => {
        order.push('late');
        return { text: `${payload.text} + late` };
      },
    });

    bus.tap<{ text: string }>('turn:before_prompt', {
      owner: 'plugin-early',
      priority: 10,
      handler: async (payload) => {
        order.push('early');
        return { text: `${payload.text} + early` };
      },
    });

    const result = await bus.runHook(
      'turn:before_prompt',
      { text: 'start' },
      { source: 'plugin-world', storyId: 's1', branchId: 'b1' },
    );

    expect(order).toEqual(['early', 'late']);
    expect(result.aborted).toBe(false);
    expect(result.payload).toEqual({ text: 'start + early + late' });
  });

  test('stops downstream hooks immediately when a handler vetoes', async () => {
    const bus = new CoreBus();
    const ran: string[] = [];

    bus.tap<{ delta: string }>('world:before_apply', {
      owner: 'plugin-validator',
      priority: 10,
      handler: async (_payload, ctx) => {
        ran.push('validator');
        ctx.veto('teleportation forbidden');
      },
    });

    bus.tap<{ delta: string }>('world:before_apply', {
      owner: 'plugin-after',
      priority: 50,
      handler: async (payload) => {
        ran.push('after');
        return payload;
      },
    });

    const result = await bus.runHook(
      'world:before_apply',
      { delta: 'move:tavern->castle' },
      { source: 'plugin-world', branchId: 'b1' },
    );

    expect(ran).toEqual(['validator']);
    expect(result.aborted).toBe(true);
    expect(result.reason).toBe('teleportation forbidden');
  });

  test('halts hook pipeline immediately when AbortSignal is aborted', async () => {
    const bus = new CoreBus();
    const controller = new AbortController();
    const ran: string[] = [];

    bus.tap<{ step: number }>('turn:generate', {
      owner: 'p1',
      priority: 10,
      handler: async (payload) => {
        ran.push('p1');
        controller.abort('branch switched');
        return { step: payload.step + 1 };
      },
    });

    bus.tap<{ step: number }>('turn:generate', {
      owner: 'p2',
      priority: 20,
      handler: async (payload) => {
        ran.push('p2');
        return { step: payload.step + 1 };
      },
    });

    const result = await bus.runHook(
      'turn:generate',
      { step: 0 },
      { source: 'world', branchId: 'b1', signal: controller.signal },
    );

    expect(ran).toEqual(['p1']);
    expect(result.aborted).toBe(true);
    expect(result.reason).toBe('branch switched');
  });

  test('disposeOwner removes all event and hook subscriptions for that plugin', async () => {
    const bus = new CoreBus();
    let count = 0;

    bus.on('ping', () => { count++; }, 'temp-plugin');
    bus.tap<{ n: number }>('calc', {
      owner: 'temp-plugin',
      handler: (p) => ({ n: p.n + 10 }),
    });

    bus.disposeOwner('temp-plugin');

    await bus.emit({ type: 'ping', source: 'test', payload: {} });
    const hookRes = await bus.runHook('calc', { n: 1 }, { source: 'test' });

    expect(count).toBe(0);
    expect(hookRes.payload.n).toBe(1);
  });
});
