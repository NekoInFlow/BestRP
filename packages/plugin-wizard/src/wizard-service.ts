import type { PluginScope } from '@bestrp/core';
import type { DbService } from '@bestrp/plugin-db';
import type { BranchService } from '@bestrp/plugin-branches';
import type { LorebookService } from '@bestrp/plugin-lorebook';
import type { ModelService } from '@bestrp/plugin-models';
import { validateWorldState, type WorldService } from '@bestrp/plugin-world';
import { buildOpeningFromBlueprint } from './opening';
import { buildPresetBlueprint, listBuiltinPresets } from './presets';
import type {
  CreatedWorldResult,
  CreateFromPresetInput,
  GenerateFromIdeaInput,
  WizardPresetSummary,
  WizardService,
  WorldBlueprint,
} from './types';

export interface WizardDeps {
  readonly db: DbService;
  readonly world: WorldService;
  readonly branches: BranchService;
  readonly lorebook: LorebookService;
  readonly models: ModelService;
  readonly scope: PluginScope;
}

const WIZARD_SYSTEM_PROMPT = [
  'Ты AI-Мастер Миров BestRP. По короткой идее игрока создай цельный, играбельный стартовый мир на русском.',
  'Верни СТРОГО JSON формата WorldBlueprint:',
  '{ "title": string, "intro": string, "systemMain": string, "worldState": WorldState, "loreEntries": LoreEntry[], "facts": [{ "content": string, "isPublic": boolean, "holders"?: string[] }] }',
  'Требования к worldState (проверяются строгим валидатором):',
  '- schemaVersion: 1, playerActorId: "hero", clock: { day: 1, hour: 0..23, minute: 0..59 }',
  '- locations: 3..6 узлов, ключ словаря равен id, все connections ведут на реально существующие location id',
  '- actors: минимум "hero" (isPlayer: true) + 2..4 NPC, каждый в существующей locationId',
  '- items: holderType in "actor"|"location"|"none" (если none -> holderId: null)',
  '- quests: status входит в allowedStatuses',
  '- Добавь минимум 2 записи loreEntries и 1 публичный + 1 секретный факт (isPublic: false, holders: [npcId]).',
].join('\n');

export class WizardServiceImpl implements WizardService {
  constructor(private readonly deps: WizardDeps) {}

  listPresets(): WizardPresetSummary[] {
    return listBuiltinPresets();
  }

  async createFromPreset(input: CreateFromPresetInput): Promise<CreatedWorldResult> {
    const bp = buildPresetBlueprint(input.presetId);
    const customized = customizeBlueprint(bp, input.customTitle, input.heroName);
    return this.commitBlueprint(customized, false);
  }

  async generateFromIdea(input: GenerateFromIdeaInput): Promise<CreatedWorldResult> {
    const idea = input.idea.trim();
    if (!idea) {
      throw new Error('World idea cannot be empty');
    }

    const writerSlot = this.deps.models.getSlotConfig('writer');
    if (writerSlot?.hasApiKey) {
      const res = await this.deps.models.generateWithRepair<WorldBlueprint>({
        slot: 'writer',
        messages: [
          { role: 'system', content: WIZARD_SYSTEM_PROMPT },
          {
            role: 'user',
            content: `Идея мира: ${idea}\nИмя героя: ${input.heroName?.trim() || 'Герой'}`,
          },
        ],
        playerAction: idea,
        stateSummary: 'Проверяй, что все connections/locationId/holderId ссылаются на существующие ID.',
        validate(raw) {
          const cleaned = raw.replace(/^```json\s*|\s*```$/g, '').trim();
          const parsed = JSON.parse(cleaned) as WorldBlueprint;
          if (!parsed || typeof parsed !== 'object' || !parsed.title || !parsed.worldState) {
            return { ok: false, errors: ['Missing required fields: title, intro, worldState'] };
          }
          const stateErrors = validateWorldState(parsed.worldState);
          if (stateErrors.length > 0) {
            return { ok: false, errors: stateErrors };
          }
          return {
            ok: true,
            value: {
              title: parsed.title,
              intro: parsed.intro || `История начинается: ${idea}`,
              systemMain: parsed.systemMain || `Ты рассказчик мира «${parsed.title}».`,
              worldState: parsed.worldState,
              loreEntries: Array.isArray(parsed.loreEntries) ? parsed.loreEntries : [],
              facts: Array.isArray(parsed.facts) ? parsed.facts : [],
            },
          };
        },
      });

      if (res.ok && res.value) {
        return this.commitBlueprint(res.value, true);
      }
    }

    // Offline / no-API-key deterministic adaptation so Wizard still works out of the box
    const fallbackPresetId = pickPresetForIdea(idea, input.fallbackPresetId);
    const base = buildPresetBlueprint(fallbackPresetId);
    const title = idea.length <= 54 ? idea : `${idea.slice(0, 51)}...`;
    const adapted: WorldBlueprint = {
      ...customizeBlueprint(base, title, input.heroName),
      intro: `${base.intro}\n\nЗавязка: ${idea}`,
    };
    return this.commitBlueprint(adapted, false);
  }

  async commitBlueprint(blueprint: WorldBlueprint, usedAi = false): Promise<CreatedWorldResult> {
    // Allow sibling plugins to enrich newly generated worlds before committing (extensible Wizard!)
    const hookRes = await this.deps.scope.runHook<WorldBlueprint>(
      'wizard:before_commit',
      blueprint,
      {},
    );
    const finalBp = hookRes.payload;

    // Стартовая сцена — часть мира, а не текста на экране (09-PLAN 2.2).
    const opening = buildOpeningFromBlueprint(finalBp);
    const worldStateWithOpening = opening
      ? { ...finalBp.worldState, opening }
      : finalBp.worldState;

    const errors = validateWorldState(worldStateWithOpening);
    if (errors.length > 0) {
      throw new Error(`Invalid world blueprint: ${errors.join('; ')}`);
    }

    const story = this.deps.db.createStory({
      title: finalBp.title,
      meta: { systemMain: finalBp.systemMain },
    });
    const main = this.deps.db.getMainBranch(story.id)!;
    this.deps.branches.setActiveBranch(story.id, main.id);

    this.deps.world.initWorld(story.id, main.id, worldStateWithOpening);

    this.deps.db.appendEvent({
      storyId: story.id,
      branchId: main.id,
      kind: 'narrative',
      payload: {
        role: 'assistant',
        text: finalBp.intro,
        mode: usedAi ? 'cloud' : 'demo',
      },
    });

    for (const entry of finalBp.loreEntries) {
      this.deps.lorebook.upsertEntry(story.id, main.id, entry);
    }

    for (const f of finalBp.facts) {
      this.deps.db.addFact({
        storyId: story.id,
        branchId: main.id,
        content: f.content,
        factType: f.factType ?? 'world',
        trustLevel: 'canon',
        isPublic: f.isPublic,
        knowledge:
          !f.isPublic && f.holders
            ? f.holders.map((h) => ({
                holderId: h,
                epistemicState: 'hides' as const,
                sourceHolder: 'self',
              }))
            : undefined,
      });
    }

    return {
      storyId: story.id,
      branchId: main.id,
      title: finalBp.title,
      usedAi,
      loreEntriesCount: finalBp.loreEntries.length,
      factsCount: finalBp.facts.length,
    };
  }
}

function customizeBlueprint(
  bp: WorldBlueprint,
  customTitle?: string,
  heroName?: string,
): WorldBlueprint {
  const ws = structuredClone(bp.worldState);
  if (heroName && heroName.trim() && ws.actors[ws.playerActorId]) {
    ws.actors[ws.playerActorId]!.name = heroName.trim();
  }
  return {
    ...bp,
    title: customTitle && customTitle.trim() ? customTitle.trim() : bp.title,
    worldState: ws,
  };
}

function pickPresetForIdea(idea: string, explicit?: string): string {
  if (explicit) return explicit;
  const lower = idea.toLowerCase();
  if (/космос|станц|орбит|корабл|кибер|робот|планет/i.test(lower)) return 'orbital-station';
  if (/крепост|осад|рыцар|маг|дракон|перевал|меч|замок/i.test(lower)) return 'frontier-citadel';
  return 'noir-port';
}
