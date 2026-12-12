export type LorePosition = 'before' | 'after';
export type SecondaryKeyLogic = 'and_any' | 'not_any' | 'and_all' | 'not_all';

export interface LoreEntry {
  readonly id: string;
  readonly title: string;
  readonly keys: readonly string[];
  readonly secondaryKeys?: readonly string[];
  readonly secondaryLogic?: SecondaryKeyLogic;
  readonly content: string;
  readonly position: LorePosition;
  readonly constant?: boolean;
  readonly enabled?: boolean;
  readonly order: number;
  readonly excludeRecursion?: boolean;
  readonly preventRecursion?: boolean;
  /** File 18 / 25 §131: keep active for N turns after activation, then cool down for M turns. */
  readonly sticky?: number;
  readonly cooldown?: number;
  /** AD-6: if set and non-empty, ONLY these viewer IDs can trigger/receive this entry. */
  readonly viewerFilter?: readonly string[];
  /** Закон мира (09-PLAN 2.5): постоянная запись, которую видно отдельным списком. */
  readonly kind?: 'law';
}

export interface EvaluateLorebookInput {
  readonly storyId: string;
  readonly branchId: string;
  readonly viewerId: string;
  readonly scanText: string;
  readonly maxRecursionDepth?: number;
  readonly tokenBudget?: number;
  /** Optional current turn number to drive sticky/cooldown tracking (§131). */
  readonly turnNumber?: number;
}

export interface EvaluateLorebookResult {
  readonly before: LoreEntry[];
  readonly after: LoreEntry[];
  readonly activatedIds: string[];
}

export interface LorebookService {
  upsertEntry(storyId: string, branchId: string, entry: LoreEntry): void;
  listEntries(storyId: string, branchId: string): LoreEntry[];
  deleteEntry(storyId: string, branchId: string, entryId: string): void;
  evaluate(input: EvaluateLorebookInput): EvaluateLorebookResult;
}
