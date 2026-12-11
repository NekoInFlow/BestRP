import type { BestRPPlugin } from '@bestrp/core';

export interface DiceRollResult {
  readonly sides: number;
  readonly value: number;
  readonly label?: string;
}

export interface DiceApi {
  roll(sides?: number, label?: string, rng?: () => number): DiceRollResult;
}

interface TurnPromptPayload {
  promptBlocks?: string[];
  rollRequest?: { sides?: number; label?: string };
  [key: string]: unknown;
}

// Zero runtime imports so this plugin runs both in workspace and next to a standalone .exe
const dicePlugin: BestRPPlugin = {
  manifest: {
    id: 'dice',
    name: 'Кубик (d20)',
    version: '0.1.0',
    description: 'Внешний демо-плагин: сервис броска кубика и перехват хода до отправки в ИИ.',
    permissions: ['service:dice', 'hooks:turn:before_prompt', 'events:dice.rolled'],
  },
  apply(_ctx, scope) {
    const diceApi: DiceApi = {
      roll(sides = 20, label?: string, rng: () => number = Math.random): DiceRollResult {
        const safeSides = Math.max(2, Math.floor(sides));
        const value = Math.floor(rng() * safeSides) + 1;
        return { sides: safeSides, value, label };
      },
    };

    scope.provide('dice', diceApi);

    scope.tap<TurnPromptPayload>('turn:before_prompt', {
      priority: 40,
      handler: async (payload, hookCtx) => {
        if (!payload.rollRequest) return payload;

        const result = diceApi.roll(payload.rollRequest.sides ?? 20, payload.rollRequest.label);
        const labelPart = result.label ? ` (${result.label})` : '';
        const line = `[Бросок d${result.sides}${labelPart}: выпало ${result.value}]`;

        await scope.emit('dice.rolled', result, {
          storyId: hookCtx.storyId,
          branchId: hookCtx.branchId,
          turnId: hookCtx.turnId,
          correlationId: hookCtx.correlationId,
        });

        return {
          ...payload,
          promptBlocks: [...(payload.promptBlocks ?? []), line],
        };
      },
    });
  },
};

export default dicePlugin;
