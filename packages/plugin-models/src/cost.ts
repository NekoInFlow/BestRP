import type { ChatMessage, ModelPricing, TokenUsage } from './types';

/**
 * Russian-safe token estimator grounded in research/ТЕХ_КОРПУС/16_РУССКИЙ_ЯЗЫК.md [Р].
 * Cyrillic text costs ~1.5x-2.12x more tokens than English -> use 2.2 RU chars/token safety margin,
 * and 4.0 chars/token for Latin/ASCII.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  let cyrillic = 0;
  let other = 0;

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if ((code >= 0x0400 && code <= 0x04ff) || (code >= 0x0500 && code <= 0x052f)) {
      cyrillic++;
    } else {
      other++;
    }
  }

  return Math.max(1, Math.ceil(cyrillic / 2.2 + other / 4.0));
}

export function estimateMessagesTokens(messages: readonly ChatMessage[]): number {
  let total = 3; // Conversation framing overhead
  for (const msg of messages) {
    total += 4 + estimateTokens(msg.content);
  }
  return total;
}

export function calculateCostUsd(usage: TokenUsage, pricing?: ModelPricing): number {
  if (!pricing) return 0;
  const cached = Math.min(usage.cachedPromptTokens, usage.promptTokens);
  const uncached = Math.max(0, usage.promptTokens - cached);

  const inputCost = (uncached / 1_000_000) * pricing.inputPer1M;
  const cachedCost = (cached / 1_000_000) * pricing.cachedInputPer1M;
  const outputCost = (usage.completionTokens / 1_000_000) * pricing.outputPer1M;

  return Number((inputCost + cachedCost + outputCost).toFixed(8));
}
