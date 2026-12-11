import type { FactType } from '@bestrp/plugin-db';
import type { LoreEntry } from '@bestrp/plugin-lorebook';
import type { WorldState } from '@bestrp/plugin-world';

export interface WizardPresetSummary {
  readonly id: string;
  readonly title: string;
  readonly genre: string;
  readonly tagline: string;
  readonly locationsCount: number;
  readonly actorsCount: number;
}

export interface BlueprintFact {
  readonly content: string;
  readonly isPublic: boolean;
  readonly holders?: readonly string[];
  readonly factType?: FactType;
}

export interface WorldBlueprint {
  readonly title: string;
  readonly intro: string;
  readonly systemMain: string;
  readonly worldState: WorldState;
  readonly loreEntries: readonly LoreEntry[];
  readonly facts: readonly BlueprintFact[];
}

export interface CreateFromPresetInput {
  readonly presetId: string;
  readonly customTitle?: string;
  readonly heroName?: string;
}

export interface GenerateFromIdeaInput {
  readonly idea: string;
  readonly heroName?: string;
  readonly fallbackPresetId?: string;
}

export interface CreatedWorldResult {
  readonly storyId: string;
  readonly branchId: string;
  readonly title: string;
  readonly usedAi: boolean;
  readonly loreEntriesCount: number;
  readonly factsCount: number;
}

export interface WizardService {
  listPresets(): WizardPresetSummary[];
  createFromPreset(input: CreateFromPresetInput): Promise<CreatedWorldResult>;
  generateFromIdea(input: GenerateFromIdeaInput): Promise<CreatedWorldResult>;
  commitBlueprint(blueprint: WorldBlueprint, usedAi?: boolean): Promise<CreatedWorldResult>;
}
