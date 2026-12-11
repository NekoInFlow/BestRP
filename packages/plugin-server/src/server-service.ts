import type { PluginScope } from '@bestrp/core';
import type { DbService, FactRecord } from '@bestrp/plugin-db';
import type { BranchService } from '@bestrp/plugin-branches';
import type { CompiledPrompt, ContextService, PromptBlockBreakdown } from '@bestrp/plugin-context';
import type { LorebookService, LoreEntry } from '@bestrp/plugin-lorebook';
import type { CardsService } from '@bestrp/plugin-cards';
import type { WizardService } from '@bestrp/plugin-wizard';
import type { ModelService } from '@bestrp/plugin-models';
import type { TurnService } from '@bestrp/plugin-turn';
import type { SimulationService } from '@bestrp/plugin-simulation';
import {
  buildStateProjection,
  type ValidationMode,
  type WorldDeltaEvent,
  type WorldService,
  type WorldState,
} from '@bestrp/plugin-world';
import {
  buildDemoTurnProposal,
  createPortCityWorldState,
  PORT_CITY_CHARACTERS,
  PORT_CITY_CONTROL_PROMPT,
  PORT_CITY_INTRO_TEXT,
  PORT_CITY_LORE_BEFORE,
  PORT_CITY_SYSTEM_MAIN,
} from './starter-world';
import type { ServerPluginOptions, ServerService, UiProvider } from './types';

interface NarrativeTurnPayload {
  readonly role: 'user' | 'assistant' | 'system';
  readonly text: string;
  readonly diceNote?: string;
  readonly appliedDeltas?: WorldDeltaEvent[];
  readonly warnings?: string[];
  readonly mode?: 'cloud' | 'demo';
  readonly costUsd?: number;
}

interface StoredModelSlot {
  readonly baseUrl: string;
  readonly model: string;
  readonly apiKey?: string;
}

const HEADLESS_FALLBACK_HTML = `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>BestRP — Headless Runtime</title></head>
<body style="font-family:sans-serif;background:#141619;color:#e8e6e1;padding:32px;">
<h1>BestRP Runtime запущен</h1>
<p>API доступен по адресу <code>/api/bootstrap</code>. Подключите плагин <code>plugin:ui</code> для веб-интерфейса.</p>
</body></html>`;

export interface ServerDeps {
  readonly db: DbService;
  readonly world: WorldService;
  readonly branches: BranchService;
  readonly models: ModelService;
  readonly context: ContextService;
  readonly scope: PluginScope;
}

export class BunServerService implements ServerService {
  readonly port: number;
  readonly host: string;
  private uiProvider: UiProvider | null = null;
  private validatorMode: ValidationMode = 'strict';
  private lastPromptMeta: {
    immutablePrefixHash: string;
    totalTokens: number;
    availableBudget: number;
    breakdown: PromptBlockBreakdown[];
  } | null = null;
  private readonly server: ReturnType<typeof Bun.serve>;

  constructor(
    private readonly deps: ServerDeps,
    private readonly options: ServerPluginOptions = {},
  ) {
    this.host = options.host ?? '127.0.0.1';
    this.loadSavedModelSlots();
    this.ensureStarterStory();

    this.server = Bun.serve({
      hostname: this.host,
      port: options.port ?? 3777,
      // Proven Bun gotcha: default idleTimeout=10s kills long SSE streams!
      idleTimeout: 255,
      fetch: (req) => this.handleRequest(req),
    });
    this.port = this.server.port ?? (options.port ?? 3777);
  }

  getUrl(): string {
    return `http://${this.host}:${this.port}`;
  }

  setUiProvider(provider: UiProvider | null): void {
    this.uiProvider = provider;
  }

  stop(): void {
    this.server.stop(true);
  }

  private loadSavedModelSlots(): void {
    for (const slot of ['writer', 'worker'] as const) {
      const publicCfg = this.deps.db.getSetting<StoredModelSlot>(`models.${slot}.public`);
      const secretKey = this.deps.db.getSetting<string>(`models.${slot}.apiKey`) ?? '';
      if (publicCfg && publicCfg.baseUrl && publicCfg.model) {
        this.deps.models.configureSlot(slot, {
          baseUrl: publicCfg.baseUrl,
          model: publicCfg.model,
          apiKey: secretKey,
        });
      }
    }
  }

  private ensureStarterStory(): { storyId: string; branchId: string } {
    const stories = this.deps.db.listStories();
    if (stories.length > 0) {
      const first = stories[0]!;
      const activeId =
        this.deps.branches.getActiveBranchId(first.id) ??
        this.deps.db.getMainBranch(first.id)!.id;
      this.deps.branches.setActiveBranch(first.id, activeId);
      return { storyId: first.id, branchId: activeId };
    }

    const story = this.deps.db.createStory({ title: 'Портовый город' });
    const main = this.deps.db.getMainBranch(story.id)!;
    this.deps.branches.setActiveBranch(story.id, main.id);
    this.deps.world.initWorld(story.id, main.id, createPortCityWorldState());

    this.deps.db.appendEvent({
      storyId: story.id,
      branchId: main.id,
      kind: 'narrative',
      payload: {
        role: 'assistant',
        text: PORT_CITY_INTRO_TEXT,
        mode: 'demo',
      } satisfies NarrativeTurnPayload,
    });

    this.deps.db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Таверна «Три короны» открыта и принимает вечерних моряков',
      factType: 'world',
      trustLevel: 'canon',
      isPublic: true,
    });

    this.deps.db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Мария прячет старый ключ от погреба за дубовой бочкой и не доверяет советнику Вельду',
      factType: 'character',
      trustLevel: 'witnessed',
      isPublic: false,
      knowledge: [{ holderId: 'maria', epistemicState: 'hides', sourceHolder: 'self' }],
    });

    this.deps.db.addFact({
      storyId: story.id,
      branchId: main.id,
      content: 'Этой ночью к северному причалу должна подойти торговая шхуна без ходовых огней',
      factType: 'event',
      trustLevel: 'witnessed',
      isPublic: false,
      knowledge: [{ holderId: 'maria', epistemicState: 'knows', sourceHolder: 'self' }],
    });

    return { storyId: story.id, branchId: main.id };
  }

  private async handleRequest(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const { pathname } = url;

    try {
      // UI entry served strictly through the pluggable UiProvider (AD-2)
      if (req.method === 'GET' && pathname === '/') {
        const html = this.uiProvider ? this.uiProvider.renderIndexHtml() : HEADLESS_FALLBACK_HTML;
        return new Response(html, {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }

      if (req.method === 'GET' && pathname === '/api/bootstrap') {
        const reqStoryId = url.searchParams.get('storyId') ?? undefined;
        const reqBranchId = url.searchParams.get('branchId') ?? undefined;
        return jsonResponse(this.buildBootstrapPayload(reqStoryId, reqBranchId));
      }

      if (req.method === 'POST' && pathname === '/api/settings/models') {
        const body = (await req.json()) as {
          slot?: string;
          baseUrl?: string;
          model?: string;
          apiKey?: string;
        };
        if (!body.slot || !body.baseUrl || !body.model) {
          return jsonResponse({ error: 'slot, baseUrl, and model are required' }, 400);
        }
        const existingKey = this.deps.db.getSetting<string>(`models.${body.slot}.apiKey`) ?? '';
        const finalKey =
          typeof body.apiKey === 'string' && body.apiKey.trim().length > 0
            ? body.apiKey.trim()
            : existingKey;

        this.deps.db.setSetting(
          `models.${body.slot}.public`,
          { baseUrl: body.baseUrl.trim(), model: body.model.trim() },
          { isSecret: false },
        );
        if (finalKey.length > 0) {
          this.deps.db.setSetting(`models.${body.slot}.apiKey`, finalKey, { isSecret: true });
        }

        this.deps.models.configureSlot(body.slot, {
          baseUrl: body.baseUrl.trim(),
          model: body.model.trim(),
          apiKey: finalKey,
        });

        return jsonResponse({
          ok: true,
          slot: this.deps.models.getSlotConfig(body.slot),
        });
      }

      if (req.method === 'POST' && pathname === '/api/settings/validator') {
        const body = (await req.json()) as { mode?: ValidationMode };
        if (body.mode !== 'strict' && body.mode !== 'soft') {
          return jsonResponse({ error: 'mode must be strict or soft' }, 400);
        }
        this.validatorMode = body.mode;
        return jsonResponse({ ok: true, validatorMode: this.validatorMode });
      }

      if (req.method === 'POST' && pathname === '/api/wizard/preset') {
        const wizard = this.deps.scope.optional<WizardService>('wizard');
        if (!wizard) return jsonResponse({ error: 'Wizard plugin is not mounted' }, 503);
        const body = (await req.json()) as { presetId?: string; customTitle?: string; heroName?: string };
        const created = await wizard.createFromPreset({
          presetId: body.presetId ?? 'noir-port',
          customTitle: body.customTitle,
          heroName: body.heroName,
        });
        return jsonResponse({
          ok: true,
          created,
          bootstrap: this.buildBootstrapPayload(created.storyId, created.branchId),
        });
      }

      if (req.method === 'POST' && pathname === '/api/wizard/idea') {
        const wizard = this.deps.scope.optional<WizardService>('wizard');
        if (!wizard) return jsonResponse({ error: 'Wizard plugin is not mounted' }, 503);
        const body = (await req.json()) as { idea?: string; heroName?: string };
        if (!body.idea || !body.idea.trim()) {
          return jsonResponse({ error: 'idea is required' }, 400);
        }
        const created = await wizard.generateFromIdea({
          idea: body.idea.trim(),
          heroName: body.heroName,
        });
        return jsonResponse({
          ok: true,
          created,
          bootstrap: this.buildBootstrapPayload(created.storyId, created.branchId),
        });
      }

      // Story-scoped endpoints: /api/stories/:storyId/...
      const storyMatch = pathname.match(/^\/api\/stories\/([^/]+)\/(.+)$/);
      if (storyMatch) {
        const storyId = decodeURIComponent(storyMatch[1]!);
        const rest = storyMatch[2]!;

        if (req.method === 'POST' && rest === 'branches') {
          const body = (await req.json()) as { name?: string; fromBranchId?: string; atSeq?: number };
          const fromBranchId =
            body.fromBranchId ??
            this.deps.branches.getActiveBranchId(storyId) ??
            this.deps.db.getMainBranch(storyId)!.id;
          const fromBranch = this.deps.db.getBranch(fromBranchId);
          if (!fromBranch) return jsonResponse({ error: 'Source branch not found' }, 404);

          const branch = this.deps.branches.forkBranch({
            storyId,
            fromBranchId,
            atSeq: body.atSeq ?? fromBranch.headSeq,
            name: body.name?.trim() || `Ветка #${this.deps.db.listBranches(storyId).length + 1}`,
          });
          return jsonResponse({ ok: true, branch, branches: this.deps.db.listBranches(storyId) });
        }

        if (req.method === 'POST' && rest === 'branches/switch') {
          const body = (await req.json()) as { branchId?: string };
          if (!body.branchId) return jsonResponse({ error: 'branchId required' }, 400);
          this.deps.branches.switchBranch(storyId, body.branchId);
          return jsonResponse(this.buildBootstrapPayload(storyId, body.branchId));
        }

        if (req.method === 'POST' && rest === 'turn/stream') {
          const body = (await req.json()) as {
            branchId?: string;
            action?: string;
            rollDice?: boolean;
          };
          return this.handleTurnStream(storyId, body, req.signal);
        }

        if (req.method === 'POST' && rest === 'director/events') {
          const body = (await req.json()) as { branchId?: string; events?: unknown[] };
          const branchId =
            body.branchId ??
            this.deps.branches.getActiveBranchId(storyId) ??
            this.deps.db.getMainBranch(storyId)!.id;

          const res = await this.deps.world.proposeAndApply({
            storyId,
            branchId,
            source: 'director',
            mode: 'strict',
            events: body.events ?? [],
          });
          return jsonResponse({
            ...res,
            worldState: this.deps.world.getWorldState(storyId, branchId),
          });
        }

        if (req.method === 'POST' && rest === 'director/facts') {
          const body = (await req.json()) as {
            branchId?: string;
            content?: string;
            isPublic?: boolean;
            holders?: string[];
          };
          const branchId =
            body.branchId ??
            this.deps.branches.getActiveBranchId(storyId) ??
            this.deps.db.getMainBranch(storyId)!.id;
          if (!body.content || !body.content.trim()) {
            return jsonResponse({ error: 'content is required' }, 400);
          }

          const fact = this.deps.db.addFact({
            storyId,
            branchId,
            content: body.content.trim(),
            factType: 'world',
            trustLevel: 'canon',
            isPublic: body.isPublic !== false,
            knowledge:
              body.isPublic === false
                ? (body.holders ?? []).map((h) => ({
                    holderId: h,
                    epistemicState: 'knows' as const,
                    sourceHolder: 'director',
                  }))
                : undefined,
          });
          return jsonResponse({ ok: true, fact, facts: this.listDirectorFacts(storyId, branchId) });
        }

        if (req.method === 'POST' && rest === 'cards/import') {
          const cards = this.deps.scope.optional<CardsService>('cards');
          if (!cards) return jsonResponse({ error: 'Cards plugin is not mounted' }, 503);
          const body = (await req.json()) as {
            branchId?: string;
            filename?: string;
            base64Data?: string;
            rawJson?: string;
          };
          const branchId =
            body.branchId ??
            this.deps.branches.getActiveBranchId(storyId) ??
            this.deps.db.getMainBranch(storyId)!.id;

          let parsed;
          if (body.base64Data && (body.filename?.toLowerCase().endsWith('.png') ?? false)) {
            const bytes = new Uint8Array(Buffer.from(body.base64Data, 'base64'));
            parsed = cards.parsePng(bytes);
          } else if (body.rawJson) {
            parsed = cards.parseJson(body.rawJson);
          } else if (body.base64Data) {
            const text = Buffer.from(body.base64Data, 'base64').toString('utf8');
            parsed = cards.parseJson(text);
          } else {
            return jsonResponse({ error: 'Provide rawJson or base64Data' }, 400);
          }

          const summary = cards.importIntoStory(storyId, branchId, parsed.card);
          this.deps.db.addFact({
            storyId,
            branchId,
            content: `Персонаж «${summary.name}»: ${summary.description.slice(0, 320)}`,
            factType: 'character',
            trustLevel: 'canon',
            isPublic: true,
          });

          return jsonResponse({
            ok: true,
            summary,
            warnings: parsed.warnings,
            bootstrap: this.buildBootstrapPayload(storyId, branchId),
          });
        }

        if (req.method === 'POST' && rest === 'director/lore') {
          const lorebook = this.deps.scope.optional<LorebookService>('lorebook');
          if (!lorebook) return jsonResponse({ error: 'Lorebook plugin is not mounted' }, 503);
          const body = (await req.json()) as {
            branchId?: string;
            title?: string;
            keys?: string[];
            content?: string;
            position?: 'before' | 'after';
            constant?: boolean;
            viewerFilter?: string[];
          };
          const branchId =
            body.branchId ??
            this.deps.branches.getActiveBranchId(storyId) ??
            this.deps.db.getMainBranch(storyId)!.id;
          if (!body.content || !body.content.trim()) {
            return jsonResponse({ error: 'content is required' }, 400);
          }

          const entry: LoreEntry = {
            id: `dir_lore_${crypto.randomUUID().slice(0, 8)}`,
            title: body.title?.trim() || 'Запись лорбука',
            keys: Array.isArray(body.keys) ? body.keys.filter(Boolean) : [],
            content: body.content.trim(),
            position: body.position === 'before' ? 'before' : 'after',
            constant: Boolean(body.constant),
            order: 70,
            viewerFilter: body.viewerFilter && body.viewerFilter.length > 0 ? body.viewerFilter : undefined,
          };
          lorebook.upsertEntry(storyId, branchId, entry);
          return jsonResponse({
            ok: true,
            entry,
            loreEntries: lorebook.listEntries(storyId, branchId),
          });
        }

        const invMatch = rest.match(/^director\/facts\/([^/]+)\/invalidate$/);
        if (req.method === 'POST' && invMatch) {
          const factId = decodeURIComponent(invMatch[1]!);
          const body = (await req.json().catch(() => ({}))) as {
            branchId?: string;
            reason?: string;
          };
          const branchId =
            body.branchId ??
            this.deps.branches.getActiveBranchId(storyId) ??
            this.deps.db.getMainBranch(storyId)!.id;
          this.deps.db.invalidateFact(factId, {
            branchId,
            reason: body.reason ?? 'Отменено Режиссёром',
          });
          return jsonResponse({ ok: true, facts: this.listDirectorFacts(storyId, branchId) });
        }

        if (req.method === 'GET' && rest === 'simulation') {
          const sim = this.deps.scope.optional<SimulationService>('simulation');
          if (!sim) return jsonResponse({ error: 'Simulation plugin is not mounted' }, 503);
          const branchId =
            url.searchParams.get('branchId') ??
            this.deps.branches.getActiveBranchId(storyId) ??
            this.deps.db.getMainBranch(storyId)!.id;
          return jsonResponse({ ok: true, simulation: sim.getSnapshot(storyId, branchId) });
        }

        if (req.method === 'POST' && rest === 'world/advance') {
          const sim = this.deps.scope.optional<SimulationService>('simulation');
          if (!sim) return jsonResponse({ error: 'Simulation plugin is not mounted' }, 503);
          const body = (await req.json().catch(() => ({}))) as {
            branchId?: string;
            minutes?: number;
            untilHour?: number;
            reason?: string;
          };
          const branchId =
            body.branchId ??
            this.deps.branches.getActiveBranchId(storyId) ??
            this.deps.db.getMainBranch(storyId)!.id;

          let minutes = typeof body.minutes === 'number' && Number.isFinite(body.minutes) ? body.minutes : 60;
          if (typeof body.untilHour === 'number' && Number.isFinite(body.untilHour)) {
            const currentClock = this.deps.world.getWorldState(storyId, branchId).clock;
            const nowMinOfDay = currentClock.hour * 60 + currentClock.minute;
            const targetMinOfDay = Math.max(0, Math.min(23, Math.floor(body.untilHour))) * 60;
            minutes = targetMinOfDay > nowMinOfDay ? targetMinOfDay - nowMinOfDay : 24 * 60 - nowMinOfDay + targetMinOfDay;
          }

          const result = await sim.advanceWorld(storyId, branchId, Math.max(1, Math.round(minutes)), {
            reason: body.reason,
          });

          const visibleLines = result.newEvents
            .filter((e) => e.visibility === 'direct' || e.visibility === 'report')
            .slice(-4)
            .map((e) => '• ' + e.summary);
          const pad = (n: number) => String(n).padStart(2, '0');
          const header = `Прошло времени: +${result.elapsedMinutes} мин (День ${result.currentClock.day}, ${pad(result.currentClock.hour)}:${pad(result.currentClock.minute)}).`;
          const feedText =
            visibleLines.length > 0
              ? `${header}\n${visibleLines.join('\n')}`
              : `${header}\nМир спокойно живёт своей жизнью за кадром.`;

          this.deps.db.appendEvent({
            storyId,
            branchId,
            kind: 'narrative',
            actorId: null,
            payload: {
              role: 'system',
              text: feedText,
              mode: 'demo',
              costUsd: 0,
            } satisfies NarrativeTurnPayload,
          });

          return jsonResponse({
            ok: true,
            result,
            bootstrap: this.buildBootstrapPayload(storyId, branchId),
          });
        }
      }

      return jsonResponse({ error: 'Not found' }, 404);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return jsonResponse({ error: msg }, 500);
    }
  }

  private async handleTurnStream(
    storyId: string,
    body: { branchId?: string; action?: string; rollDice?: boolean },
    signal: AbortSignal,
  ): Promise<Response> {
    const action = body.action?.trim();
    if (!action) {
      return jsonResponse({ error: 'action is required' }, 400);
    }

    const branchId =
      body.branchId ??
      this.deps.branches.getActiveBranchId(storyId) ??
      this.deps.db.getMainBranch(storyId)!.id;

    const writerSlot = this.deps.models.getSlotConfig('writer');
    const useCloud = Boolean(writerSlot?.hasApiKey);
    const turnService = this.deps.scope.optional<TurnService>('turn');
    const lorebook = this.deps.scope.optional<LorebookService>('lorebook');
    const statePreview = this.deps.world.getWorldState(storyId, branchId);
    const evaluatedLore = lorebook
      ? lorebook.evaluate({
          storyId,
          branchId,
          viewerId: statePreview.playerActorId,
          scanText: action,
        })
      : { before: [], after: [], activatedIds: [] };
    const dynamicLoreBefore = evaluatedLore.before.map((e) => e.content).join('\n\n') || PORT_CITY_LORE_BEFORE;
    const dynamicLoreAfter = evaluatedLore.after.map((e) => e.content);

    // Step 2.1: When cloud model + plugin:turn are active, use real 2-slot streaming (Writer + Worker)
    if (useCloud && turnService) {
      const encoder = new TextEncoder();
      const recentHistory = this.extractNarrativeTurns(storyId, branchId).map((t) => ({
        role: t.role,
        content: t.text,
      }));
      const sse = new ReadableStream({
        start: async (controller) => {
          const send = (event: string, data: unknown) => {
            controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
          };
          try {
            const turnRes = await turnService.executeTurn({
              storyId,
              branchId,
              action,
              systemMain: PORT_CITY_SYSTEM_MAIN,
              worldInfoBefore: dynamicLoreBefore,
              worldInfoAfter: dynamicLoreAfter,
              characterCards: PORT_CITY_CHARACTERS,
              recentHistory: [...recentHistory, { role: 'user', content: action }],
              validatorMode: this.validatorMode,
              rollDice: body.rollDice,
              signal,
              onDelta(chunk) {
                send('delta', { text: chunk });
              },
            });

            if (turnRes.diceNote) {
              send('dice', { line: turnRes.diceNote });
            }
            this.lastPromptMeta = {
              immutablePrefixHash: turnRes.compiledPrompt.immutablePrefixHash,
              totalTokens: turnRes.compiledPrompt.totalTokens,
              availableBudget: turnRes.compiledPrompt.availableBudget,
              breakdown: turnRes.compiledPrompt.breakdown,
            };

            const workerOutcome = await turnRes.workerPromise;
            send('done', {
              bootstrap: this.buildBootstrapPayload(storyId, branchId),
              validationOk: workerOutcome.status === 'committed' && workerOutcome.errors.length === 0,
              validationErrors: workerOutcome.errors,
              validationWarnings: workerOutcome.warnings,
              workerStatus: workerOutcome.status,
            });
          } catch (err) {
            send('error', { message: err instanceof Error ? err.message : String(err) });
          } finally {
            controller.close();
          }
        },
      });
      return new Response(sse, {
        status: 200,
        headers: {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-cache',
        },
      });
    }

    // Persist user action in append-only event log (demo fallback path)
    this.deps.db.appendEvent({
      storyId,
      branchId,
      kind: 'narrative',
      actorId: 'hero',
      payload: { role: 'user', text: action } satisfies NarrativeTurnPayload,
    });

    const stateBefore = this.deps.world.getWorldState(storyId, branchId);
    const projection = buildStateProjection(stateBefore, stateBefore.playerActorId);
    const recentHistory = this.extractNarrativeTurns(storyId, branchId).map((t) => ({
      role: t.role,
      content: t.text,
    }));

    const recalledFacts = this.deps.db
      .searchFacts({
        storyId,
        branchId,
        viewerId: stateBefore.playerActorId,
        query: action,
        limit: 5,
      })
      .map((f) => f.content);

    const compiled: CompiledPrompt = await this.deps.context.compilePrompt({
      storyId,
      branchId,
      maxContextTokens: 8192,
      maxResponseTokens: 800,
      systemMain: PORT_CITY_SYSTEM_MAIN,
      worldInfoBefore: dynamicLoreBefore,
      worldInfoAfter: dynamicLoreAfter,
      characterCards: PORT_CITY_CHARACTERS,
      stateProjection: formatProjectionText(projection),
      recalledFacts,
      recentHistory,
      controlPrompts: PORT_CITY_CONTROL_PROMPT,
      hookExtras: body.rollDice
        ? { rollRequest: { sides: 20, label: 'Проверка действия' } }
        : undefined,
      signal,
    });

    this.lastPromptMeta = {
      immutablePrefixHash: compiled.immutablePrefixHash,
      totalTokens: compiled.totalTokens,
      availableBudget: compiled.availableBudget,
      breakdown: compiled.breakdown,
    };

    // Extract any injected dice roll line from external plugins/dice
    const diceLine = compiled.messages
      .map((m) => m.content)
      .find((c) => c.includes('[Бросок d'));

    const guard = this.deps.branches.createTaskGuard(storyId, branchId);

    const encoder = new TextEncoder();
    const sse = new ReadableStream({
      start: async (controller) => {
        const send = (event: string, data: unknown) => {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        };

        try {
          if (diceLine) {
            send('dice', { line: diceLine });
          }

          let narration = '';
          let proposedEvents: unknown[] = [];
          let costUsd = 0;

          if (useCloud) {
            const repairRes = await this.deps.models.generateWithRepair<{
              narration: string;
              events: unknown[];
            }>({
              slot: 'writer',
              messages: compiled.messages,
              playerAction: action,
              stateSummary: formatProjectionText(projection),
              signal: guard.signal,
              validate(raw) {
                try {
                  const cleaned = raw.replace(/^```json\s*|\s*```$/g, '').trim();
                  const parsed = JSON.parse(cleaned) as { narration?: unknown; events?: unknown };
                  if (typeof parsed.narration !== 'string' || !Array.isArray(parsed.events)) {
                    return { ok: false, errors: ['Expected {"narration": string, "events": array}'] };
                  }
                  return { ok: true, value: { narration: parsed.narration, events: parsed.events } };
                } catch (e) {
                  return { ok: false, errors: [`JSON parse error: ${(e as Error).message}`] };
                }
              },
            });

            costUsd = repairRes.totalCostUsd;
            if (repairRes.ok && repairRes.value) {
              narration = repairRes.value.narration;
              proposedEvents = repairRes.value.events;
            } else {
              narration = repairRes.rawText || 'Модель вернула некорректный ответ.';
              proposedEvents = [];
            }

            // Stream out text in clean readable slices
            for (const chunk of sliceWords(narration, 8)) {
              send('delta', { text: chunk });
            }
          } else {
            // Built-in deterministic Demo Narrator (0 API key required)
            const demo = buildDemoTurnProposal(action, stateBefore, diceLine);
            narration = demo.narration;
            proposedEvents = demo.events;
            for (const chunk of sliceWords(narration, 6)) {
              send('delta', { text: chunk });
              await Bun.sleep(10);
            }
          }

          const applied = await guard.commit(async () => {
            const res = await this.deps.world.proposeAndApply({
              storyId,
              branchId,
              source: 'llm',
              mode: this.validatorMode,
              events: proposedEvents,
              signal: guard.signal,
            });

            const finalText = res.ok
              ? narration
              : `${narration}\n\n[Валидатор канона остановил невозможное действие: ${res.errors.join('; ')}]`;

            this.deps.db.appendEvent({
              storyId,
              branchId,
              kind: 'narrative',
              payload: {
                role: 'assistant',
                text: finalText,
                diceNote: diceLine,
                appliedDeltas: res.appliedEvents,
                warnings: res.ok ? res.warnings : res.errors,
                mode: useCloud ? 'cloud' : 'demo',
                costUsd,
              } satisfies NarrativeTurnPayload,
            });

            return { res, finalText };
          });

          if (!applied.committed) {
            send('aborted', { reason: 'stale_branch' });
          } else {
            send('done', {
              bootstrap: this.buildBootstrapPayload(storyId, branchId),
              validationOk: applied.value!.res.ok,
              validationErrors: applied.value!.res.errors,
              validationWarnings: applied.value!.res.warnings,
            });
          }
        } catch (err) {
          send('error', { message: err instanceof Error ? err.message : String(err) });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(sse, {
      status: 200,
      headers: {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-cache',
      },
    });
  }

  private buildBootstrapPayload(storyId?: string, branchId?: string) {
    const ensured = this.ensureStarterStory();
    const activeStoryId = storyId ?? ensured.storyId;
    const story = this.deps.db.getStory(activeStoryId) ?? this.deps.db.getStory(ensured.storyId)!;
    const activeBranchId =
      branchId ??
      this.deps.branches.getActiveBranchId(story.id) ??
      this.deps.db.getMainBranch(story.id)!.id;

    const worldState = this.deps.world.getWorldState(story.id, activeBranchId);
    const projection = buildStateProjection(worldState, worldState.playerActorId);
    const turns = this.extractNarrativeTurns(story.id, activeBranchId);
    const branches = this.deps.db.listBranches(story.id);
    const facts = this.listDirectorFacts(story.id, activeBranchId);
    const lorebook = this.deps.scope.optional<LorebookService>('lorebook');
    const wizard = this.deps.scope.optional<WizardService>('wizard');
    const simulation = this.deps.scope.optional<SimulationService>('simulation');

    return {
      story,
      stories: this.deps.db.listStories(),
      activeBranchId,
      branches,
      worldState,
      projection,
      turns,
      facts,
      loreEntries: lorebook ? lorebook.listEntries(story.id, activeBranchId) : [],
      wizardPresets: wizard ? wizard.listPresets() : [],
      simulation: simulation ? simulation.getSnapshot(story.id, activeBranchId) : null,
      validatorMode: this.validatorMode,
      plugins: this.options.getPluginRecords ? this.options.getPluginRecords() : [],
      modelSlots: {
        writer: this.deps.models.getSlotConfig('writer') ?? null,
        worker: this.deps.models.getSlotConfig('worker') ?? null,
      },
      usageStats: this.deps.models.getUsageStats(),
      lastPromptMeta: this.lastPromptMeta,
      lastPromptBreakdown: this.lastPromptMeta?.breakdown ?? [],
    };
  }

  private extractNarrativeTurns(storyId: string, branchId: string) {
    return this.deps.db
      .listEvents(storyId, branchId)
      .filter((e) => e.kind === 'narrative')
      .map((e) => {
        const p = e.payload as NarrativeTurnPayload;
        return {
          id: e.id,
          seq: e.seq,
          createdAt: e.createdAt,
          role: p.role,
          text: p.text,
          diceNote: p.diceNote,
          appliedDeltas: p.appliedDeltas ?? [],
          warnings: p.warnings ?? [],
          mode: p.mode ?? 'demo',
          costUsd: p.costUsd ?? 0,
        };
      });
  }

  private listDirectorFacts(storyId: string, branchId: string): FactRecord[] {
    return this.deps.db.listActiveFacts(storyId, branchId);
  }
}

function formatProjectionText(proj: ReturnType<typeof buildStateProjection>): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const exits = proj.connectedLocations.map((l) => `${l.name} (${l.id})`).join(', ');
  const actors = proj.actorsHere.map((a) => `${a.name} (${a.id})`).join(', ');
  const items = proj.visibleItems.map((i) => `${i.name} (${i.id})`).join(', ');
  return [
    `Время: День ${proj.clock.day}, ${pad(proj.clock.hour)}:${pad(proj.clock.minute)}`,
    `Текущая локация: ${proj.location.name} (${proj.location.id})`,
    `Доступные выходы: ${exits || 'нет'}`,
    `Персонажи рядом: ${actors || 'никого'}`,
    `Видимые предметы: ${items || 'нет'}`,
    `Валидные ID локаций: ${proj.validIds.locations.join(', ')}`,
    `Валидные ID предметов: ${proj.validIds.items.join(', ')}`,
  ].join('\n');
}

function sliceWords(text: string, wordsPerChunk: number): string[] {
  const words = text.split(/(\s+)/);
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += wordsPerChunk * 2) {
    chunks.push(words.slice(i, i + wordsPerChunk * 2).join(''));
  }
  return chunks.length > 0 ? chunks : [text];
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}
