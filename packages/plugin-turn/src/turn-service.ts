import type { PluginScope } from '@bestrp/core';
import { classifyRussianFactPair, type DbService, type FactType } from '@bestrp/plugin-db';
import type { BranchService } from '@bestrp/plugin-branches';
import type { ContextService } from '@bestrp/plugin-context';
import type { MemoryService } from '@bestrp/plugin-memory';
import type { ChatMessage, ModelService } from '@bestrp/plugin-models';
import {
  buildStateProjection,
  cloneWorldState,
  validateAndApplyEvent,
  type WorldDeltaEvent,
  type WorldService,
} from '@bestrp/plugin-world';
import type {
  ExecuteTurnInput,
  ExecuteTurnResult,
  ExtractedFactProposal,
  TurnService,
  WorkerOutcome,
} from './types';

export interface TurnDeps {
  readonly db: DbService;
  readonly world: WorldService;
  readonly branches: BranchService;
  readonly models: ModelService;
  readonly context: ContextService;
  readonly scope: PluginScope;
}

const NARRATOR_CONTROL_PROMPT =
  'Отвечай художественной прозой на русском от лица живого мира. Не выводи JSON и служебные теги.';

const WORKER_SYSTEM_PROMPT = [
  'Ты точный экстрактор состояния мира BestRP.',
  'По действию игрока, прозе рассказчика и компактному паспорту мира верни ТОЛЬКО JSON:',
  '{"events":[...],"facts":[{"content":"...","isPublic":true,"holders":["actorId"],"factType":"world"}]}',
  'Допустимые kind событий: move_actor, transfer_item, set_flag, adjust_stat, adjust_relationship, set_quest_status, advance_time.',
  'Используй ТОЛЬКО существующие ID из паспорта мира. Все текстовые поля (reason, content) пиши СТРОГО на русском языке. Если изменений нет — верни пустые массивы.',
].join('\n');

/**
 * 2-Slot Turn Orchestrator (file 29 [З] + file 16 [Р] + file 08 [Р]):
 * 1) Writer slot streams Russian prose immediately (~1s TTFT)
 * 2) Worker slot runs asynchronously under Branch TaskGuard extracting validated deltas & AD-5/AD-6 facts
 */
export class TwoSlotTurnService implements TurnService {
  constructor(private readonly deps: TurnDeps) {}

  async executeTurn(input: ExecuteTurnInput): Promise<ExecuteTurnResult> {
    const action = input.action.trim();
    if (!action) {
      throw new Error('Player action cannot be empty');
    }

    const stateBefore = this.deps.world.getWorldState(input.storyId, input.branchId);
    const projection = buildStateProjection(stateBefore, stateBefore.playerActorId);
    const stateSummary = formatCompactProjection(projection);

    // Record user action first
    this.deps.db.appendEvent({
      storyId: input.storyId,
      branchId: input.branchId,
      kind: 'narrative',
      actorId: stateBefore.playerActorId,
      payload: { role: 'user', text: action },
    });

    const memory = this.deps.scope.optional<MemoryService>('memory');
    let recalledFacts: string[];
    let mergedCheckpoints: string[] = [...(input.checkpoints ?? [])];

    if (memory) {
      const recall = memory.recallForTurn({
        storyId: input.storyId,
        branchId: input.branchId,
        viewerId: stateBefore.playerActorId,
        query: action,
        limit: 6,
      });
      if (mergedCheckpoints.length === 0 && recall.checkpoints.length > 0) {
        mergedCheckpoints = recall.checkpoints.map((c) => c.summary);
      }
      const onStageNpcs = projection.actorsHere
        .filter((a) => !a.isPlayer)
        .map((a) => ({ id: a.id, name: a.name }));
      const npcPerspectiveLines =
        onStageNpcs.length > 0
          ? memory.buildScenePerspective({
              storyId: input.storyId,
              branchId: input.branchId,
              actors: onStageNpcs,
              query: action,
              limitPerActor: 3,
            })
          : [];
      recalledFacts = [...recall.factLines, ...npcPerspectiveLines];
    } else {
      recalledFacts = this.deps.db
        .searchFacts({
          storyId: input.storyId,
          branchId: input.branchId,
          viewerId: stateBefore.playerActorId,
          query: action,
          limit: 6,
        })
        .map((f) => f.content);
    }

    const history = input.recentHistory ?? [
      { role: 'user', content: action },
    ];

    const compiledPrompt = await this.deps.context.compilePrompt({
      storyId: input.storyId,
      branchId: input.branchId,
      maxContextTokens: input.maxContextTokens ?? 8192,
      maxResponseTokens: input.maxResponseTokens ?? 800,
      systemMain: input.systemMain,
      worldInfoBefore: input.worldInfoBefore,
      characterCards: input.characterCards,
      checkpoints: mergedCheckpoints.length > 0 ? mergedCheckpoints : undefined,
      worldInfoAfter: input.worldInfoAfter,
      stateProjection: stateSummary,
      recalledFacts,
      recentHistory: history,
      controlPrompts: NARRATOR_CONTROL_PROMPT,
      hookExtras: input.rollDice
        ? { rollRequest: { sides: 20, label: 'Проверка действия' } }
        : undefined,
      signal: input.signal,
    });

    const diceNote = compiledPrompt.messages
      .map((m) => m.content)
      .find((c) => c.includes('[Бросок d'));

    // Capture TaskGuard BEFORE Writer/Worker run so branch switch invalidates stale background commits
    const guard = this.deps.branches.createTaskGuard(input.storyId, input.branchId);

    // --- STAGE 1: WRITER STREAMS PURE PROSE FIRST (with clean Real-time Interruption support) ---
    let partialBuffer = '';
    let interrupted = false;
    let writerText = '';
    let writerCostUsd = 0;

    try {
      const writerRes = await this.deps.models.generate({
        slot: 'writer',
        messages: compiledPrompt.messages,
        stream: true,
        signal: input.signal ?? guard.signal,
        onDelta: (chunk) => {
          partialBuffer += chunk;
          input.onDelta?.(chunk);
        },
      });
      writerText = writerRes.text.trim();
      writerCostUsd = writerRes.costUsd;
    } catch (err) {
      if (input.signal?.aborted && partialBuffer.trim().length > 0) {
        interrupted = true;
        writerText = `${partialBuffer.trim()} — [перебито игроком]`;
      } else {
        throw err;
      }
    }

    const narration = writerText;

    await guard.commit(() => {
      this.deps.db.appendEvent({
        storyId: input.storyId,
        branchId: input.branchId,
        kind: 'narrative',
        payload: {
          role: 'assistant',
          text: narration,
          diceNote,
          mode: 'cloud',
          costUsd: writerCostUsd,
          ...(interrupted ? { interrupted: true } : {}),
        },
      });
    });

    // Periodic Pyre checkpoint every 6 narrative events (zero extra LLM cost by default)
    if (memory && guard.isValid()) {
      await memory
        .maybeCreateCheckpoint({
          storyId: input.storyId,
          branchId: input.branchId,
          everyNTurns: 6,
          summarize: (recentTexts) =>
            recentTexts
              .map((t) => (t.length > 140 ? `${t.slice(0, 140)}…` : t))
              .join(' | '),
        })
        .catch(() => {});
    }

    // --- STAGE 2: BACKGROUND WORKER EXTRACTS DELTAS & FACTS (NON-BLOCKING) ---
    const workerSlot = this.deps.models.getSlotConfig('worker') ? 'worker' : 'writer';
    const workerPromise = interrupted
      ? Promise.resolve(emptyOutcome('committed'))
      : this.runWorkerExtraction({
          slot: workerSlot,
          storyId: input.storyId,
          branchId: input.branchId,
          action,
          narration,
          stateSummary,
          validatorMode: input.validatorMode ?? 'strict',
          guard,
        });

    return {
      narration,
      diceNote,
      writerCostUsd,
      compiledPrompt,
      workerPromise,
    };
  }

  private async runWorkerExtraction(params: {
    slot: string;
    storyId: string;
    branchId: string;
    action: string;
    narration: string;
    stateSummary: string;
    validatorMode: 'strict' | 'soft';
    guard: ReturnType<BranchService['createTaskGuard']>;
  }): Promise<WorkerOutcome> {
    const { guard } = params;

    if (!guard.isValid()) {
      return emptyOutcome('aborted_stale_branch');
    }

    const messages: ChatMessage[] = [
      { role: 'system', content: WORKER_SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          'ПАСПОРТ МИРА:',
          params.stateSummary,
          'ДЕЙСТВИЕ ИГРОКА:',
          params.action,
          'ОТВЕТ РАССКАЗЧИКА:',
          params.narration,
        ].join('\n\n'),
      },
    ];

    const stateSnapshot = this.deps.world.getWorldState(params.storyId, params.branchId);

    let repairRes;
    try {
      repairRes = await this.deps.models.generateWithRepair<{
        events: unknown[];
        facts: ExtractedFactProposal[];
      }>({
        slot: params.slot,
        messages,
        playerAction: params.action,
        stateSummary: params.stateSummary,
        signal: guard.signal,
        validate(raw) {
          const cleaned = raw.replace(/^```json\s*|\s*```$/g, '').trim();
          const parsed = JSON.parse(cleaned) as { events?: unknown; facts?: unknown };
          if (!parsed || typeof parsed !== 'object') {
            return { ok: false, errors: ['Expected JSON object'] };
          }
          const events = Array.isArray(parsed.events) ? parsed.events : [];
          const facts = Array.isArray(parsed.facts) ? (parsed.facts as ExtractedFactProposal[]) : [];

          // Dry-run every extracted event through LAE validator so 1-shot repair catches invalid IDs!
          const dryState = cloneWorldState(stateSnapshot);
          const errors: string[] = [];
          for (let i = 0; i < events.length; i++) {
            const check = validateAndApplyEvent(dryState, events[i], 'llm');
            if (!check.ok) {
              errors.push(`events[${i}]: ${check.error ?? 'invalid'}`);
            }
          }
          if (errors.length > 0) {
            return { ok: false, errors };
          }
          return { ok: true, value: { events, facts } };
        },
      });
    } catch (err) {
      if (!guard.isValid() || guard.signal.aborted) {
        return emptyOutcome('aborted_stale_branch');
      }
      return {
        ...emptyOutcome('failed'),
        errors: [err instanceof Error ? err.message : String(err)],
      };
    }

    if (!guard.isValid()) {
      return emptyOutcome('aborted_stale_branch', repairRes.totalCostUsd);
    }

    if (!repairRes.ok || !repairRes.value) {
      return {
        ...emptyOutcome('failed', repairRes.totalCostUsd),
        errors: repairRes.errors,
      };
    }

    const extracted = repairRes.value;
    const commitRes = await guard.commit(async () => {
      let appliedEvents: WorldDeltaEvent[] = [];
      let errors: string[] = [];
      let warnings: string[] = [];

      if (extracted.events.length > 0) {
        const applyRes = await this.deps.world.proposeAndApply({
          storyId: params.storyId,
          branchId: params.branchId,
          source: 'llm',
          mode: params.validatorMode,
          events: extracted.events,
          signal: guard.signal,
        });
        appliedEvents = applyRes.appliedEvents;
        errors = applyRes.errors;
        warnings = applyRes.warnings;
      }

      // Apply extracted facts using file 16 [Р] Russian dedup/negation guard + AD-5 invalidation + AD-6 visibility
      let factsAdded = 0;
      let factsInvalidated = 0;
      let factsSkippedAsDuplicate = 0;

      if (extracted.facts.length > 0) {
        const existingFacts = this.deps.db.listActiveFacts(params.storyId, params.branchId);

        for (const candidate of extracted.facts) {
          const text = typeof candidate?.content === 'string' ? candidate.content.trim() : '';
          if (!text) continue;

          let isDuplicate = false;
          for (const existing of existingFacts) {
            const relation = classifyRussianFactPair(existing.content, text);
            if (relation === 'duplicate') {
              isDuplicate = true;
              break;
            }
            if (relation === 'state_change') {
              this.deps.db.invalidateFact(existing.id, {
                branchId: params.branchId,
                reason: `Заменён новым фактом: ${text.slice(0, 120)}`,
              });
              factsInvalidated++;
            }
          }

          if (isDuplicate) {
            factsSkippedAsDuplicate++;
            continue;
          }

          const isPublic = candidate.isPublic !== false;
          const holders = Array.isArray(candidate.holders)
            ? candidate.holders.filter((h): h is string => typeof h === 'string' && h.length > 0)
            : [];
          const factType: FactType = candidate.factType ?? 'event';

          const added = this.deps.db.addFact({
            storyId: params.storyId,
            branchId: params.branchId,
            content: text,
            factType,
            trustLevel: 'witnessed',
            isPublic,
            knowledge: isPublic
              ? undefined
              : holders.map((h) => ({
                  holderId: h,
                  epistemicState: 'knows' as const,
                  sourceHolder: 'scene',
                })),
          });
          existingFacts.push(added);
          factsAdded++;
        }
      }

      return { appliedEvents, errors, warnings, factsAdded, factsInvalidated, factsSkippedAsDuplicate };
    });

    if (!commitRes.committed || !commitRes.value) {
      return emptyOutcome('aborted_stale_branch', repairRes.totalCostUsd);
    }

    const outcome: WorkerOutcome = {
      status: 'committed',
      appliedEvents: commitRes.value.appliedEvents,
      repaired: repairRes.repaired,
      factsAdded: commitRes.value.factsAdded,
      factsInvalidated: commitRes.value.factsInvalidated,
      factsSkippedAsDuplicate: commitRes.value.factsSkippedAsDuplicate,
      errors: commitRes.value.errors,
      warnings: commitRes.value.warnings,
      costUsd: repairRes.totalCostUsd,
    };

    await this.deps.scope.emit('turn.worker_completed', outcome, {
      storyId: params.storyId,
      branchId: params.branchId,
    });

    return outcome;
  }
}

function emptyOutcome(
  status: WorkerOutcome['status'],
  costUsd = 0,
): WorkerOutcome {
  return {
    status,
    appliedEvents: [],
    repaired: false,
    factsAdded: 0,
    factsInvalidated: 0,
    factsSkippedAsDuplicate: 0,
    errors: [],
    warnings: [],
    costUsd,
  };
}

function formatCompactProjection(proj: ReturnType<typeof buildStateProjection>): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const exits = proj.connectedLocations.map((l) => `${l.name} (${l.id})`).join(', ');
  const actors = proj.actorsHere.map((a) => `${a.name} (${a.id})`).join(', ');
  const items = proj.visibleItems.map((i) => `${i.name} (${i.id})`).join(', ');
  return [
    `Время: День ${proj.clock.day}, ${pad(proj.clock.hour)}:${pad(proj.clock.minute)}`,
    `Локация: ${proj.location.name} (${proj.location.id})`,
    `Выходы: ${exits || 'нет'}`,
    `Персонажи рядом: ${actors || 'никого'}`,
    `Видимые предметы: ${items || 'нет'}`,
    `Валидные ID локаций: ${proj.validIds.locations.join(', ')}`,
    `Валидные ID персонажей: ${proj.validIds.actors.join(', ')}`,
    `Валидные ID предметов: ${proj.validIds.items.join(', ')}`,
    `Валидные ID квестов: ${proj.validIds.quests.join(', ')}`,
  ].join('\n');
}
