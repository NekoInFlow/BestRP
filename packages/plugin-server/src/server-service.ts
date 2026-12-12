import { existsSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import type { PluginScope } from '@bestrp/core';
import type { DbService, FactRecord } from '@bestrp/plugin-db';
import type { BranchService } from '@bestrp/plugin-branches';
import type { CompiledPrompt, ContextService, PromptBlockBreakdown } from '@bestrp/plugin-context';
import type { LorebookService, LoreEntry } from '@bestrp/plugin-lorebook';
import type { CardsService } from '@bestrp/plugin-cards';
import { buildPersonPassport } from './passport';
import type { WizardService } from '@bestrp/plugin-wizard';
import type { ModelService } from '@bestrp/plugin-models';
import { diagnoseDryTurns, type TurnService } from '@bestrp/plugin-turn';
import type { SimulationService } from '@bestrp/plugin-simulation';
import {
  buildStateProjection,
  validateAndApplyEvent,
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
import { BRICK_KIND_LABELS, buildBrickApplication, listBricks, getBrick } from './bricks';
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

      if (req.method === 'GET' && pathname.startsWith('/api/assets/')) {
        const rawName = decodeURIComponent(pathname.slice('/api/assets/'.length));
        const safeName = basename(rawName);
        if (!/^[a-zA-Z0-9._-]+\.png$/i.test(safeName)) {
          return jsonResponse({ error: 'Invalid asset filename' }, 400);
        }
        const fullPath = resolve(process.cwd(), 'data', 'assets', safeName);
        if (!existsSync(fullPath)) {
          return jsonResponse({ error: 'Asset not found' }, 404);
        }
        return new Response(readFileSync(fullPath), {
          status: 200,
          headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' },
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

        if (req.method === 'POST' && rest === 'mode') {
          const body = (await req.json()) as { playMode?: 'lite' | 'living' };
          if (body.playMode !== 'lite' && body.playMode !== 'living') {
            return jsonResponse({ error: 'playMode must be lite or living' }, 400);
          }
          this.deps.db.setSetting(`story.${storyId}.playMode`, body.playMode, { isSecret: false });
          return jsonResponse({
            ok: true,
            playMode: body.playMode,
            bootstrap: this.buildBootstrapPayload(storyId),
          });
        }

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

        // Паспорт персонажа (09-PLAN 3.5): отношение, что знает, цель и страх. Тайна — отдельным полем.
        if (req.method === 'GET' && rest.startsWith('people/') && rest.endsWith('/passport')) {
          const actorId = decodeURIComponent(rest.slice('people/'.length, -'/passport'.length));
          const branchId =
            url.searchParams.get('branchId') ??
            this.deps.branches.getActiveBranchId(storyId) ??
            this.deps.db.getMainBranch(storyId)!.id;

          const passport = buildPersonPassport(
            {
              db: this.deps.db,
              world: this.deps.world,
              cards: this.deps.scope.optional<CardsService>('cards'),
              simulation: this.deps.scope.optional<SimulationService>('simulation'),
            },
            { storyId, branchId, actorId },
          );
          if (!passport) return jsonResponse({ error: 'Такого жителя нет в мире' }, 404);
          return jsonResponse({ ok: true, passport });
        }

        // Карточка жителя (09-PLAN 3.1): блоки сохраняются отдельно и идут в промпт частями.
        if (req.method === 'POST' && rest === 'people/sheets') {
          const cards = this.deps.scope.optional<CardsService>('cards');
          if (!cards) return jsonResponse({ error: 'Плагин карточек не подключён' }, 503);
          const body = (await req.json()) as {
            branchId?: string;
            sheet?: {
              actorId?: string;
              name?: string;
              appearance?: string;
              character?: string;
              speechTags?: string[];
              speechExamples?: string[];
              goal?: string;
              fear?: string;
              secret?: string;
            };
          };
          const branchId =
            body.branchId ??
            this.deps.branches.getActiveBranchId(storyId) ??
            this.deps.db.getMainBranch(storyId)!.id;

          const sheet = body.sheet;
          if (!sheet || !sheet.actorId || !sheet.name) {
            return jsonResponse({ error: 'Карточке нужны actorId и имя' }, 400);
          }
          const worldState = this.deps.world.getWorldState(storyId, branchId);
          if (!worldState.actors[sheet.actorId]) {
            return jsonResponse({ error: 'Такого жителя нет в мире' }, 400);
          }

          const saved = cards.saveSheet(storyId, branchId, {
            actorId: sheet.actorId,
            name: sheet.name,
            appearance: sheet.appearance ?? '',
            character: sheet.character ?? '',
            speechTags: Array.isArray(sheet.speechTags) ? sheet.speechTags : [],
            speechExamples: Array.isArray(sheet.speechExamples) ? sheet.speechExamples : [],
            goal: sheet.goal ?? '',
            fear: sheet.fear ?? '',
            secret: sheet.secret ?? '',
          });

          return jsonResponse({
            ok: true,
            sheet: saved,
            bootstrap: this.buildBootstrapPayload(storyId, branchId),
          });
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
          let pngBytes: Uint8Array | undefined;
          if (body.base64Data && (body.filename?.toLowerCase().endsWith('.png') ?? false)) {
            pngBytes = new Uint8Array(Buffer.from(body.base64Data, 'base64'));
            parsed = cards.parsePng(pngBytes);
          } else if (body.rawJson) {
            parsed = cards.parseJson(body.rawJson);
          } else if (body.base64Data) {
            const text = Buffer.from(body.base64Data, 'base64').toString('utf8');
            parsed = cards.parseJson(text);
          } else {
            return jsonResponse({ error: 'Provide rawJson or base64Data' }, 400);
          }

          const wsBefore = this.deps.world.getWorldState(storyId, branchId);
          const heroActor = wsBefore.actors[wsBefore.playerActorId];
          const heroName = heroActor?.name ?? 'Герой';
          const spawnLocId = heroActor?.locationId ?? Object.keys(wsBefore.locations)[0]!;

          const summary = cards.importIntoStory(storyId, branchId, parsed.card, {
            userName: heroName,
            portraitPngBytes: pngBytes,
            assetsDir: pngBytes ? resolve(process.cwd(), 'data', 'assets') : undefined,
          });

          // Spawn imported character as a real living Actor in the world (AD-3 validated!)
          let finalActorId = summary.actorId;
          if (wsBefore.actors[finalActorId]) {
            finalActorId = `${finalActorId}_${crypto.randomUUID().slice(0, 4)}`;
          }
          const spawnRes = await this.deps.world.proposeAndApply({
            storyId,
            branchId,
            source: 'director',
            mode: 'strict',
            events: [
              {
                kind: 'add_actor',
                actorId: finalActorId,
                name: summary.name,
                locationId: spawnLocId,
                description: summary.description.slice(0, 400) || `Персонаж ${summary.name}.`,
                reason: `Импорт карточки персонажа «${summary.name}»`,
              },
            ],
          });

          // Seed living profile in plugin:simulation if active
          const sim = this.deps.scope.optional<SimulationService>('simulation');
          if (sim && spawnRes.ok) {
            sim.setActorProfile(storyId, branchId, {
              actorId: finalActorId,
              hex: { drive: 1, diligence: 0, boldness: 1, warmth: 0, empathy: 1, composure: 0 },
              tier: 'deep',
              activity: 3,
              traits: [],
            });
          }

          // Store full imported card metadata (examples, alternate greetings, portrait) in branch-safe plugin_data
          this.deps.db.setPluginData({
            pluginId: 'cards',
            storyId,
            branchId,
            key: `card:${finalActorId}`,
            value: {
              actorId: finalActorId,
              name: summary.name,
              greeting: summary.greeting,
              mesExample: summary.mesExample,
              alternateGreetings: summary.alternateGreetings,
              portraitAssetPath: summary.portraitAssetPath ?? null,
            },
          });

          this.deps.db.addFact({
            storyId,
            branchId,
            content: `Персонаж «${summary.name}» появился в мире: ${summary.description.slice(0, 320)}`,
            factType: 'character',
            trustLevel: 'canon',
            isPublic: true,
          });

          return jsonResponse({
            ok: true,
            summary: { ...summary, actorId: finalActorId },
            spawnedInWorld: spawnRes.ok,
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
            kind?: 'law';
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
            ...(body.kind === 'law' ? { kind: 'law' as const } : {}),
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

        // Готовые куски мира (09-PLAN 2.6): место, житель, тайна, закон — в один клик.
        if (req.method === 'POST' && rest === 'bricks') {
          const body = (await req.json().catch(() => ({}))) as { brickId?: string; branchId?: string };
          const branchId =
            body.branchId ??
            this.deps.branches.getActiveBranchId(storyId) ??
            this.deps.db.getMainBranch(storyId)!.id;

          const brick = body.brickId ? getBrick(body.brickId) : undefined;
          if (!brick) return jsonResponse({ error: 'Неизвестный кирпич' }, 400);

          const state = this.deps.world.getWorldState(storyId, branchId);
          const application = buildBrickApplication(brick.id, state);
          if (!application) return jsonResponse({ error: 'Кирпич не подошёл этому миру' }, 400);

          const errors: string[] = [];
          let applied = 0;

          if (application.events.length > 0) {
            const res = await this.deps.world.proposeAndApply({
              storyId,
              branchId,
              source: 'director',
              mode: 'strict',
              events: application.events,
            });
            if (!res.ok) errors.push(...res.errors);
            applied += res.appliedEvents.length;
          }

          if (application.fact) {
            this.deps.db.addFact({
              storyId,
              branchId,
              content: application.fact.content,
              factType: 'world',
              trustLevel: 'witnessed',
              isPublic: application.fact.isPublic,
            });
            applied += 1;
          }

          if (application.law) {
            const lorebook = this.deps.scope.optional<LorebookService>('lorebook');
            if (!lorebook) {
              errors.push('Плагин лорбука не подключён');
            } else {
              lorebook.upsertEntry(storyId, branchId, {
                id: `brick_${brick.id}_${crypto.randomUUID().slice(0, 6)}`,
                title: brick.title,
                keys: [],
                content: application.law.content,
                position: 'before',
                constant: true,
                kind: 'law',
                order: 80,
              });
              applied += 1;
            }
          }

          if (errors.length > 0) {
            return jsonResponse({ ok: false, errors, bootstrap: this.buildBootstrapPayload(storyId, branchId) });
          }

          return jsonResponse({
            ok: true,
            applied,
            kindLabel: BRICK_KIND_LABELS[brick.kind],
            bootstrap: this.buildBootstrapPayload(storyId, branchId),
          });
        }

        // Пульс (09-PLAN 2.3): два хода «как будто играю», без записи в историю и без правки мира.
        if (req.method === 'POST' && rest === 'pulse') {
          const body = (await req.json().catch(() => ({}))) as {
            branchId?: string;
            actions?: string[];
          };
          const branchId =
            body.branchId ??
            this.deps.branches.getActiveBranchId(storyId) ??
            this.deps.db.getMainBranch(storyId)!.id;

          const actions =
            Array.isArray(body.actions) && body.actions.length > 0
              ? body.actions.filter((a): a is string => typeof a === 'string').slice(0, 2)
              : ['Осматриваюсь и слушаю, о чём говорят вокруг.', 'Заговариваю с тем, кто стоит ближе всех.'];

          const before = this.deps.world.getWorldState(storyId, branchId);
          const beforeTurns = this.collectTurns(storyId, branchId).length;

          const turnService = this.deps.scope.optional<TurnService>('turn');
          const storyMeta = this.deps.db.getStory(storyId)?.meta as { systemMain?: string } | undefined;

          let turns: Array<{ action: string; text: string }> = [];
          let notes: string[] = [];
          let mode: 'cloud' | 'demo' = 'demo';

          const cloud = turnService
            ? await turnService.dryRun({
                storyId,
                branchId,
                actions,
                systemMain: storyMeta?.systemMain,
              })
            : { ok: false as const, reason: 'no_model' as const, turns: [], notes: [] };

          if (cloud.ok) {
            mode = 'cloud';
            turns = cloud.turns.map((t) => ({ action: t.action, text: t.text }));
            notes = cloud.notes;
          } else {
            // Демо-режим: тот же офлайн-рассказчик, что и в обычной игре, но мир не трогаем.
            const scratch = structuredClone(before);
            for (const action of actions) {
              const proposal = buildDemoTurnProposal(action, scratch);
              turns.push({ action, text: proposal.narration });
              // События применяем только к копии и молча: настоящий мир не меняется.
              for (const evt of proposal.events) {
                validateAndApplyEvent(scratch, evt, 'llm');
              }
            }
            notes = [
              'Демо-режим без модели: показан офлайн-рассказчик, а не ваш писатель.',
              ...diagnoseDryTurns(turns),
            ];
          }

          const after = this.deps.world.getWorldState(storyId, branchId);
          const afterTurns = this.collectTurns(storyId, branchId).length;

          return jsonResponse({
            ok: true,
            mode,
            turns,
            notes,
            worldUnchanged: JSON.stringify(after) === JSON.stringify(before),
            historyUnchanged: afterTurns === beforeTurns,
          });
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

        // Branch-safe Turn Operations (T1): edit, delete, swipe, regenerate
        const turnOpMatch = rest.match(/^turns\/([^/]+)\/(edit|delete|swipe|regenerate)$/);
        if (req.method === 'POST' && turnOpMatch) {
          const targetEventId = decodeURIComponent(turnOpMatch[1]!);
          const op = turnOpMatch[2]!;
          const body = (await req.json().catch(() => ({}))) as {
            branchId?: string;
            text?: string;
            variantIndex?: number;
          };
          const branchId =
            body.branchId ??
            this.deps.branches.getActiveBranchId(storyId) ??
            this.deps.db.getMainBranch(storyId)!.id;

          const existingTurns = this.extractNarrativeTurns(storyId, branchId);
          const targetIdx = existingTurns.findIndex((t) => t.id === targetEventId);
          if (targetIdx < 0) {
            return jsonResponse({ error: 'Turn not found in active branch' }, 404);
          }
          const targetTurn = existingTurns[targetIdx]!;

          if (op === 'edit') {
            const nextText = body.text?.trim();
            if (!nextText) return jsonResponse({ error: 'text is required' }, 400);
            this.deps.db.appendEvent({
              storyId,
              branchId,
              kind: 'narrative.edit',
              payload: { targetEventId, text: nextText },
            });
            return jsonResponse({ ok: true, bootstrap: this.buildBootstrapPayload(storyId, branchId) });
          }

          if (op === 'delete') {
            this.deps.db.appendEvent({
              storyId,
              branchId,
              kind: 'narrative.delete',
              payload: { targetEventId },
            });
            return jsonResponse({ ok: true, bootstrap: this.buildBootstrapPayload(storyId, branchId) });
          }

          if (op === 'swipe') {
            const idx = Number(body.variantIndex);
            if (!Number.isInteger(idx) || idx < 0 || idx >= targetTurn.variants.length) {
              return jsonResponse({ error: 'Invalid variantIndex' }, 400);
            }
            this.deps.db.appendEvent({
              storyId,
              branchId,
              kind: 'narrative.swipe',
              payload: { targetEventId, variantIndex: idx },
            });
            return jsonResponse({ ok: true, bootstrap: this.buildBootstrapPayload(storyId, branchId) });
          }

          if (op === 'regenerate') {
            if (targetTurn.role !== 'assistant') {
              return jsonResponse({ error: 'Only assistant turns can be regenerated' }, 400);
            }
            const priorHistory = existingTurns.slice(0, targetIdx);
            const lastUserTurn = [...priorHistory].reverse().find((t) => t.role === 'user');
            const actionText = lastUserTurn?.text ?? 'Продолжи сцену иначе.';

            const writerSlot = this.deps.models.getSlotConfig('writer');
            const useCloud = Boolean(writerSlot?.hasApiKey);
            let newText = '';
            let costUsd = 0;

            if (useCloud) {
              const ws = this.deps.world.getWorldState(storyId, branchId);
              const storyRec = this.deps.db.getStory(storyId);
              const sysMain =
                typeof storyRec?.meta?.systemMain === 'string' && storyRec.meta.systemMain.trim().length > 0
                  ? storyRec.meta.systemMain
                  : PORT_CITY_SYSTEM_MAIN;
              const compiled = await this.deps.context.compilePrompt({
                storyId,
                branchId,
                maxContextTokens: 8192,
                maxResponseTokens: 800,
                systemMain: sysMain,
                characterCards: formatWorldCharacters(ws),
                stateProjection: formatProjectionText(buildStateProjection(ws, ws.playerActorId)),
                recentHistory: priorHistory.map((t) => ({ role: t.role, content: t.text })),
                controlPrompts:
                  'Предложи другой художественный вариант этой сцены на русском. Не повторяй прошлую формулировку дословно.',
              });
              const gen = await this.deps.models.generate({
                slot: 'writer',
                messages: compiled.messages,
                temperature: 0.9,
                stream: false,
              });
              newText = gen.text.trim();
              costUsd = gen.costUsd;
            } else {
              const ws = this.deps.world.getWorldState(storyId, branchId);
              const demo = buildDemoTurnProposal(actionText, ws);
              const altNo = targetTurn.variants.length + 1;
              newText = `[Вариант ${altNo}] ${demo.narration}`;
            }

            this.deps.db.appendEvent({
              storyId,
              branchId,
              kind: 'narrative.variant',
              payload: {
                targetEventId,
                text: newText,
                mode: useCloud ? 'cloud' : 'demo',
                costUsd,
              },
            });

            return jsonResponse({ ok: true, bootstrap: this.buildBootstrapPayload(storyId, branchId) });
          }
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
    const storyRec = this.deps.db.getStory(storyId);
    const dynamicSystemMain =
      typeof storyRec?.meta?.systemMain === 'string' && storyRec.meta.systemMain.trim().length > 0
        ? storyRec.meta.systemMain
        : PORT_CITY_SYSTEM_MAIN;
    const dynamicCharacterCards = formatWorldCharacters(statePreview) || PORT_CITY_CHARACTERS;
    const allTurnsBefore = this.extractNarrativeTurns(storyId, branchId);
    const recentTurnsForScan = allTurnsBefore.slice(-3);
    const loreScanText = [...recentTurnsForScan.map((t) => t.text), action].join('\n');

    const evaluatedLore = lorebook
      ? lorebook.evaluate({
          storyId,
          branchId,
          viewerId: statePreview.playerActorId,
          scanText: loreScanText,
          turnNumber: allTurnsBefore.length + 1,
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
              systemMain: dynamicSystemMain,
              worldInfoBefore: dynamicLoreBefore,
              worldInfoAfter: dynamicLoreAfter,
              characterCards: dynamicCharacterCards,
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
            this.markCatchUpSeen(storyId, branchId);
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
      systemMain: dynamicSystemMain,
      worldInfoBefore: dynamicLoreBefore,
      worldInfoAfter: dynamicLoreAfter,
      characterCards: dynamicCharacterCards,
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
            this.markCatchUpSeen(storyId, branchId);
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

  /** Сколько ходов в истории ветки: нужно, чтобы доказать «пульс ничего не записал». */
  private collectTurns(storyId: string, branchId: string): unknown[] {
    return this.deps.db
      .listEvents(storyId, branchId)
      .filter((e) => e.kind === 'narrative' || e.kind === 'narrative.edit' || e.kind === 'narrative.delete');
  }

  /** После хода игрок «увидел» мир: дайджест больше не всплывает. */
  private markCatchUpSeen(storyId: string, branchId: string): void {
    const simulation = this.deps.scope.optional<SimulationService>('simulation');
    if (!simulation) return;
    try {
      simulation.markCatchUpSeen(storyId, branchId);
    } catch {
      /* дайджест не критичен для хода */
    }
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
      playMode:
        (this.deps.db.getSetting<'lite' | 'living'>(`story.${story.id}.playMode`) ?? 'living'),
      validatorMode: this.validatorMode,
      plugins: this.options.getPluginRecords ? this.options.getPluginRecords() : [],
      modelSlots: {
        writer: this.deps.models.getSlotConfig('writer') ?? null,
        worker: this.deps.models.getSlotConfig('worker') ?? null,
      },
      usageStats: this.deps.models.getUsageStats(),
      lastPromptMeta: this.lastPromptMeta,
      lastPromptBreakdown: this.lastPromptMeta?.breakdown ?? [],
      continuePoint: this.buildContinuePoint(story, activeBranchId, projection, turns),
      bricks: listBricks().map((b) => ({ ...b, kindLabel: BRICK_KIND_LABELS[b.kind] })),
      peopleSheets: this.deps.scope.optional<CardsService>('cards')?.listSheets(story.id, activeBranchId) ?? [],
    };
  }

  /**
   * «Продолжить с места»: где остановились, чем закончилось, что случилось без нас.
   * Только видимое: скрытое сюда не попадает (см. buildCatchUpDigest).
   */
  private buildContinuePoint(
    story: { id: string; updatedAt: number },
    branchId: string,
    projection: { location: { name: string } },
    turns: ReadonlyArray<{ role: string; seq: number; text: string; deleted?: boolean }>,
  ) {
    const lastTurn = [...turns]
      .reverse()
      .find((t) => t.role === 'assistant' && !t.deleted && t.text.trim().length > 0);

    const simulation = this.deps.scope.optional<SimulationService>('simulation');
    const digest = simulation
      ? simulation.buildCatchUpDigest(story.id, branchId)
      : { lines: [] as string[], count: 0, hasNews: false };

    const worldState = this.deps.world.getWorldState(story.id, branchId);

    return {
      locationName: projection.location.name,
      clock: worldState.clock,
      lastLine: lastTurn ? lastTurn.text : null,
      lastTurnSeq: lastTurn ? lastTurn.seq : null,
      digest: digest.lines,
      hasNews: digest.hasNews,
      updatedAt: story.updatedAt,
    };
  }

  private extractNarrativeTurns(storyId: string, branchId: string) {
    interface FoldedTurn {
      id: string;
      seq: number;
      createdAt: number;
      role: 'user' | 'assistant' | 'system';
      text: string;
      variants: string[];
      activeVariantIndex: number;
      edited: boolean;
      deleted: boolean;
      diceNote?: string;
      appliedDeltas: WorldDeltaEvent[];
      warnings: string[];
      mode: 'cloud' | 'demo';
      costUsd: number;
    }

    const order: string[] = [];
    const byId = new Map<string, FoldedTurn>();

    for (const e of this.deps.db.listEvents(storyId, branchId)) {
      if (e.kind === 'narrative') {
        const p = e.payload as NarrativeTurnPayload;
        const entry: FoldedTurn = {
          id: e.id,
          seq: e.seq,
          createdAt: e.createdAt,
          role: p.role,
          text: p.text,
          variants: [p.text],
          activeVariantIndex: 0,
          edited: false,
          deleted: false,
          diceNote: p.diceNote,
          appliedDeltas: p.appliedDeltas ?? [],
          warnings: p.warnings ?? [],
          mode: p.mode ?? 'demo',
          costUsd: p.costUsd ?? 0,
        };
        order.push(e.id);
        byId.set(e.id, entry);
      } else if (e.kind === 'narrative.edit') {
        const p = e.payload as { targetEventId?: string; text?: string };
        const t = p.targetEventId ? byId.get(p.targetEventId) : undefined;
        if (t && typeof p.text === 'string') {
          t.variants[t.activeVariantIndex] = p.text;
          t.text = p.text;
          t.edited = true;
        }
      } else if (e.kind === 'narrative.delete') {
        const p = e.payload as { targetEventId?: string };
        const t = p.targetEventId ? byId.get(p.targetEventId) : undefined;
        if (t) {
          t.deleted = true;
        }
      } else if (e.kind === 'narrative.variant') {
        const p = e.payload as {
          targetEventId?: string;
          text?: string;
          mode?: 'cloud' | 'demo';
          costUsd?: number;
        };
        const t = p.targetEventId ? byId.get(p.targetEventId) : undefined;
        if (t && typeof p.text === 'string') {
          t.variants.push(p.text);
          t.activeVariantIndex = t.variants.length - 1;
          t.text = p.text;
          if (p.mode) t.mode = p.mode;
          if (typeof p.costUsd === 'number') t.costUsd += p.costUsd;
        }
      } else if (e.kind === 'narrative.swipe') {
        const p = e.payload as { targetEventId?: string; variantIndex?: number };
        const t = p.targetEventId ? byId.get(p.targetEventId) : undefined;
        if (
          t &&
          typeof p.variantIndex === 'number' &&
          p.variantIndex >= 0 &&
          p.variantIndex < t.variants.length
        ) {
          t.activeVariantIndex = p.variantIndex;
          t.text = t.variants[p.variantIndex]!;
        }
      }
    }

    return order
      .map((id) => byId.get(id)!)
      .filter((t) => !t.deleted)
      .map(({ deleted: _d, ...rest }) => rest);
  }

  private listDirectorFacts(storyId: string, branchId: string): FactRecord[] {
    return this.deps.db.listActiveFacts(storyId, branchId);
  }
}

function formatWorldCharacters(world: WorldState): string {
  return Object.values(world.actors)
    .map((a) => `${a.name} (${a.id}${a.isPlayer ? ', игрок' : ''}): ${a.description || 'житель мира'}`)
    .join('\n');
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
