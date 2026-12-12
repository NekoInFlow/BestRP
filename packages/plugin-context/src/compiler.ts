import type { PluginScope } from '@bestrp/core';
import {
  TokenBudgetExceededError,
  type CompiledPrompt,
  type CompilePromptInput,
  type ContextService,
  type PromptBlockBreakdown,
  type PromptMessage,
} from './types';

function estimateRuSafeTokens(text: string): number {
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

function sha256Hex(text: string): string {
  const hasher = new Bun.CryptoHasher('sha256');
  hasher.update(text);
  return hasher.digest('hex');
}

/**
 * 3-Tier Prompt Compiler (file 24 [О], file 27 [З], file 29 [З]):
 * 1) Immutable Prefix (systemMain + worldInfoBefore + characterCards) -> byte-stable x3 prompt cache
 * 2) Semi-Stable (checkpoints with alwaysWholeNewest + worldInfoAfter) -> 25% dynamic quota
 * 3) Fresh (stateProjection + recalledFacts 25% + recentHistory 50% + plugin hook blocks)
 * 4) Control Prompts -> STRICTLY LAST
 */
export class PromptCompilerService implements ContextService {
  constructor(private readonly scope: PluginScope) {}

  async compilePrompt(input: CompilePromptInput): Promise<CompiledPrompt> {
    const availableBudget = Math.max(0, input.maxContextTokens - input.maxResponseTokens);
    const mandatoryRatio = input.mandatoryBudgetRatio ?? 0.7;
    const mandatoryCap = Math.floor(availableBudget * mandatoryRatio);

    const breakdown: PromptBlockBreakdown[] = [];

    // --- TIER 1: IMMUTABLE PREFIX (byte-identical across turns!) ---
    const prefixParts: string[] = [];
    if (input.systemMain.trim()) prefixParts.push(input.systemMain.trim());
    if (input.worldInfoBefore?.trim()) {
      prefixParts.push(`[ЛОР МИРА]\n${input.worldInfoBefore.trim()}`);
    }
    if (input.characterCards?.trim()) {
      prefixParts.push(`[ПЕРСОНАЖИ]\n${input.characterCards.trim()}`);
    }
    const immutablePrefixText = prefixParts.join('\n\n');
    const immutablePrefixHash = sha256Hex(immutablePrefixText);
    const prefixTokens = estimateRuSafeTokens(immutablePrefixText) + 4;

    // Mandatory fresh blocks
    const stateText = `[СОСТОЯНИЕ МИРА]\n${input.stateProjection.trim()}`;
    const stateTokens = estimateRuSafeTokens(stateText) + 4;
    const controlText = input.controlPrompts.trim();
    const controlTokens = estimateRuSafeTokens(controlText) + 4;

    // Verify hard mandatory budget (70% default — throws TokenBudgetExceededError on overflow!)
    let mandatoryUsed = 0;
    const checkMandatory = (id: string, tier: PromptBlockBreakdown['tier'], tokens: number) => {
      mandatoryUsed += tokens;
      if (mandatoryUsed > mandatoryCap) {
        throw new TokenBudgetExceededError(id, mandatoryUsed, mandatoryCap);
      }
      breakdown.push({ id, tier, tokens, included: true });
    };

    checkMandatory('immutable_prefix', 'immutable_prefix', prefixTokens);
    checkMandatory('state_projection', 'fresh', stateTokens);
    checkMandatory('control_prompts', 'control', controlTokens);

    // Run `turn:before_prompt` hook so sibling/external plugins (e.g. plugins/dice) inject blocks
    const hookRes = await this.scope.runHook<{ promptBlocks: string[]; [k: string]: unknown }>(
      'turn:before_prompt',
      { promptBlocks: [], ...(input.hookExtras ?? {}) },
      { storyId: input.storyId, branchId: input.branchId, signal: input.signal },
    );

    const pluginBlocks = (hookRes.payload.promptBlocks ?? []).filter((b) => b.trim().length > 0);
    const pluginBlockText = pluginBlocks.length > 0 ? pluginBlocks.join('\n') : '';
    const pluginBlockTokens = pluginBlockText ? estimateRuSafeTokens(pluginBlockText) + 4 : 0;

    let dynamicRemaining = Math.max(0, availableBudget - mandatoryUsed - pluginBlockTokens);
    if (pluginBlockText) {
      breakdown.push({
        id: 'plugin_hooks',
        tier: 'fresh',
        tokens: pluginBlockTokens,
        included: true,
      });
    }

    // Dynamic 25 / 50 / 25 split (file 27 [З]) with unused budget rolling over to history
    const semiQuota = Math.floor(dynamicRemaining * 0.25);
    const factsQuota = Math.floor(dynamicRemaining * 0.25);
    let historyQuota = dynamicRemaining - semiQuota - factsQuota;

    // --- TIER 2: SEMI-STABLE (checkpoints newest-first with alwaysWholeNewest + worldInfoAfter) ---
    let semiUsed = 0;
    const selectedCheckpoints: string[] = [];
    const checkpoints = input.checkpoints ?? [];
    if (checkpoints.length > 0) {
      // Iterate newest -> oldest; protect the very newest checkpoint if it fits in remaining budget
      for (let i = checkpoints.length - 1; i >= 0; i--) {
        const cp = checkpoints[i]!;
        const tok = estimateRuSafeTokens(cp) + 2;
        const isNewest = i === checkpoints.length - 1;
        if (semiUsed + tok <= semiQuota || (isNewest && semiUsed + tok <= dynamicRemaining)) {
          selectedCheckpoints.unshift(cp);
          semiUsed += tok;
        } else {
          breakdown.push({
            id: `checkpoint_${i}`,
            tier: 'semi_stable',
            tokens: tok,
            included: false,
            trimmedReason: 'semi_stable_budget',
          });
        }
      }
    }

    const selectedLoreAfter: string[] = [];
    for (let i = 0; i < (input.worldInfoAfter ?? []).length; i++) {
      const lore = input.worldInfoAfter![i]!;
      const tok = estimateRuSafeTokens(lore) + 2;
      if (semiUsed + tok <= semiQuota) {
        selectedLoreAfter.push(lore);
        semiUsed += tok;
      } else {
        breakdown.push({
          id: `world_info_after_${i}`,
          tier: 'semi_stable',
          tokens: tok,
          included: false,
          trimmedReason: 'semi_stable_budget',
        });
      }
    }

    const semiParts: string[] = [];
    if (selectedCheckpoints.length > 0) {
      semiParts.push(`[КРАТКАЯ ИСТОРИЯ]\n${selectedCheckpoints.join('\n')}`);
    }
    if (selectedLoreAfter.length > 0) {
      semiParts.push(`[АКТУАЛЬНЫЙ ЛОР]\n${selectedLoreAfter.join('\n')}`);
    }
    const semiText = semiParts.join('\n\n');
    if (semiText) {
      breakdown.push({
        id: 'semi_stable',
        tier: 'semi_stable',
        tokens: semiUsed,
        included: true,
      });
    }

    // Roll over unused semi-stable quota into history
    historyQuota += Math.max(0, semiQuota - semiUsed);
    // If alwaysWholeNewest borrowed from total remaining, keep historyQuota safe
    if (semiUsed > semiQuota) {
      historyQuota = Math.max(0, historyQuota - (semiUsed - semiQuota));
    }

    // --- TIER 3A: RECALLED FACTS (25% dynamic quota, priority-ordered by caller) ---
    let factsUsed = 0;
    const selectedFacts: string[] = [];
    for (let i = 0; i < (input.recalledFacts ?? []).length; i++) {
      const fact = input.recalledFacts![i]!;
      const tok = estimateRuSafeTokens(fact) + 2;
      if (factsUsed + tok <= factsQuota) {
        selectedFacts.push(fact);
        factsUsed += tok;
      } else {
        breakdown.push({
          id: `fact_${i}`,
          tier: 'fresh',
          tokens: tok,
          included: false,
          trimmedReason: 'facts_budget',
        });
      }
    }

    const factsText =
      selectedFacts.length > 0 ? `[ИЗВЕСТНЫЕ ФАКТЫ]\n- ${selectedFacts.join('\n- ')}` : '';
    if (factsText) {
      breakdown.push({
        id: 'recalled_facts',
        tier: 'fresh',
        tokens: factsUsed,
        included: true,
      });
    }

    // Roll over unused facts quota into recent history
    historyQuota += Math.max(0, factsQuota - factsUsed);

    // --- TIER 3B: RECENT HISTORY (50%+ dynamic quota, newest preserved first + block-aligned trim §110) ---
    let historyUsed = 0;
    const selectedHistory: PromptMessage[] = [];
    const history = input.recentHistory ?? [];
    let firstIncludedIdx = history.length;
    for (let i = history.length - 1; i >= 0; i--) {
      const msg = history[i]!;
      const tok = estimateRuSafeTokens(msg.content) + 4;
      if (historyUsed + tok <= historyQuota) {
        selectedHistory.unshift(msg);
        historyUsed += tok;
        firstIncludedIdx = i;
      } else {
        breakdown.push({
          id: `history_${i}`,
          tier: 'fresh',
          tokens: tok,
          included: false,
          trimmedReason: 'history_budget',
        });
      }
    }

    // Chasm §110: when trimming long histories (>= 8 msgs), align drop boundary to blocks of 4
    // so the history prefix doesn't shift on every single turn (keeps provider cache warm).
    if (firstIncludedIdx > 0 && selectedHistory.length >= 6) {
      const blockSize = 4;
      const rem = firstIncludedIdx % blockSize;
      if (rem !== 0) {
        const extraDrop = Math.min(blockSize - rem, selectedHistory.length - 2);
        for (let k = 0; k < extraDrop; k++) {
          const dropped = selectedHistory.shift();
          if (dropped) {
            const tok = estimateRuSafeTokens(dropped.content) + 4;
            historyUsed = Math.max(0, historyUsed - tok);
            breakdown.push({
              id: `history_block_${firstIncludedIdx + k}`,
              tier: 'fresh',
              tokens: tok,
              included: false,
              trimmedReason: 'history_block_align',
            });
          }
        }
      }
    }

    if (selectedHistory.length > 0) {
      breakdown.push({
        id: 'recent_history',
        tier: 'fresh',
        tokens: historyUsed,
        included: true,
      });
    }

    // --- FINAL ASSEMBLY IN EXACT CACHE & FILE 24 ORDER ---
    // Consolidate dynamic context (semi + state + facts) into ONE clean system message before history
    // so Claude and local LLMs don't choke on 5-6 fragmented consecutive system messages.
    const messages: PromptMessage[] = [];
    messages.push({ role: 'system', content: immutablePrefixText, cacheControl: true });

    const preHistoryParts = [semiText, stateText, factsText].filter((s) => s.trim().length > 0);
    if (preHistoryParts.length > 0) {
      messages.push({ role: 'system', content: preHistoryParts.join('\n\n') });
    }

    for (const msg of selectedHistory) {
      messages.push(msg);
    }
    if (pluginBlockText) {
      messages.push({ role: 'system', content: pluginBlockText });
    }
    // Control prompts STRICTLY LAST (file 24 §2 [О])
    messages.push({ role: 'system', content: controlText });

    const totalTokens = messages.reduce(
      (sum, m) => sum + estimateRuSafeTokens(m.content) + 4,
      0,
    );

    return {
      messages,
      immutablePrefixHash,
      totalTokens,
      availableBudget,
      breakdown,
    };
  }
}
