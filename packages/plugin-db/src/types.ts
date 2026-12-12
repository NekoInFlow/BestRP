export type FactType = 'world' | 'character' | 'event' | 'relationship' | 'lore' | 'rule';

export type TrustLevel = 'canon' | 'witnessed' | 'rumor' | 'belief' | 'unverified';

export type RecordLifecycle = 'active' | 'superseded' | 'invalidated' | 'archived';

export type EpistemicState = 'knows' | 'unknown' | 'suspects' | 'false_belief' | 'hides';

export interface StoryRecord {
  readonly id: string;
  readonly title: string;
  readonly meta: Record<string, unknown>;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface BranchRecord {
  readonly id: string;
  readonly storyId: string;
  readonly name: string;
  readonly parentBranchId: string | null;
  readonly forkSeq: number;
  readonly pathHash: string;
  readonly headSeq: number;
  readonly createdAt: number;
}

export interface BranchAncestrySlice {
  readonly branchId: string;
  readonly maxSeq: number;
}

export interface EventRecord {
  readonly id: string;
  readonly storyId: string;
  readonly branchId: string;
  readonly seq: number;
  readonly kind: string;
  readonly actorId: string | null;
  readonly payload: unknown;
  readonly lifecycle: RecordLifecycle;
  readonly createdAt: number;
}

export interface KnowledgeInput {
  readonly holderId: string;
  readonly epistemicState: EpistemicState;
  readonly sourceHolder?: string;
  readonly sourceEventId?: string;
  readonly contradictsCanon?: boolean;
}

export interface FactKnowledgeRecord {
  readonly id: string;
  readonly factId: string;
  readonly storyId: string;
  readonly branchId: string;
  readonly holderId: string;
  readonly epistemicState: EpistemicState;
  readonly sourceHolder: string | null;
  readonly sourceEventId: string | null;
  readonly contradictsCanon: boolean;
  readonly learnedAtSeq: number;
  readonly createdAt: number;
}

export interface FactRecord {
  readonly id: string;
  readonly storyId: string;
  readonly branchId: string;
  readonly createdSeq: number;
  readonly content: string;
  readonly factType: FactType;
  readonly trustLevel: TrustLevel;
  readonly lifecycle: RecordLifecycle;
  readonly isPublic: boolean;
  readonly invalidatedAtSeq: number | null;
  readonly invalidationReason: string | null;
  /** Когда факт стал правдой в мире (обычно = createdSeq). */
  readonly validFromSeq: number;
  /** Событие-источник: из чего факт выведен. */
  readonly episodeEventId: string | null;
  readonly createdAt: number;
}

export interface AddFactInput {
  readonly storyId: string;
  readonly branchId: string;
  readonly content: string;
  readonly factType: FactType;
  readonly trustLevel: TrustLevel;
  readonly isPublic: boolean;
  readonly createdSeq?: number;
  /** Когда факт стал правдой. По умолчанию = createdSeq. */
  readonly validFromSeq?: number;
  /** Событие-источник для происхождения факта. */
  readonly episodeEventId?: string;
  readonly knowledge?: readonly KnowledgeInput[];
}

export interface SearchFactsInput {
  readonly storyId: string;
  readonly branchId: string;
  readonly viewerId: string;
  readonly query: string;
  readonly limit?: number;
}

export interface SearchFactsDirectorInput {
  readonly storyId: string;
  readonly branchId: string;
  readonly query: string;
  readonly limit?: number;
}

export interface PluginDataWriteInput {
  readonly pluginId: string;
  readonly storyId: string;
  readonly branchId: string;
  readonly key: string;
  readonly value: unknown;
  readonly seq?: number;
}

export interface DbPluginConfig extends Record<string, unknown> {
  readonly dbPath?: string;
}

export interface DbService {
  getSchemaVersion(): number;
  withTransaction<T>(fn: () => T): T;

  createStory(input: { id?: string; title: string; meta?: Record<string, unknown> }): StoryRecord;
  getStory(storyId: string): StoryRecord | null;
  listStories(): StoryRecord[];

  getMainBranch(storyId: string): BranchRecord | null;
  getBranch(branchId: string): BranchRecord | null;
  listBranches(storyId: string): BranchRecord[];
  createBranch(input: {
    id?: string;
    storyId: string;
    name: string;
    parentBranchId: string;
    forkSeq: number;
    pathHash: string;
  }): BranchRecord;
  getBranchAncestry(branchId: string): BranchAncestrySlice[];

  appendEvent(input: {
    id?: string;
    storyId: string;
    branchId: string;
    kind: string;
    actorId?: string | null;
    payload: unknown;
  }): EventRecord;
  listEvents(storyId: string, branchId: string): EventRecord[];

  addFact(input: AddFactInput): FactRecord;
  getFactById(factId: string, branchId?: string): FactRecord | null;
  listActiveFacts(storyId: string, branchId: string): FactRecord[];
  /** Что было правдой на ходе seq: учитывает validFrom и закрытие факта в этой ветке. */
  factsValidAt(input: { storyId: string; branchId: string; seq: number }): FactRecord[];
  invalidateFact(factId: string, options: { branchId: string; reason?: string; seq?: number }): void;
  setFactKnowledge(input: {
    storyId: string;
    branchId: string;
    factId: string;
    holderId: string;
    epistemicState: EpistemicState;
    sourceHolder?: string;
    sourceEventId?: string;
    contradictsCanon?: boolean;
  }): FactKnowledgeRecord;
  listKnowledgeForViewer(storyId: string, branchId: string, holderId: string): FactKnowledgeRecord[];
  searchFacts(input: SearchFactsInput): FactRecord[];
  searchFactsAsDirector(input: SearchFactsDirectorInput): FactRecord[];

  setSetting(key: string, value: unknown, options?: { isSecret?: boolean }): void;
  getSetting<T = unknown>(key: string): T | undefined;
  getPublicSettings(): Record<string, unknown>;

  setPluginData(input: PluginDataWriteInput): void;
  getPluginData<T = unknown>(pluginId: string, storyId: string, branchId: string, key: string): T | undefined;

  close(): void;
}
