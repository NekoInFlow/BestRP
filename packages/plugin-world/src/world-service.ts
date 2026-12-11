import type { PluginScope } from '@bestrp/core';
import type { DbService } from '@bestrp/plugin-db';
import type {
  ApplyProposalResult,
  ProposeAndApplyInput,
  ValidatorLimits,
  WorldDeltaEvent,
  WorldService,
  WorldState,
} from './types';
import {
  cloneWorldState,
  DEFAULT_VALIDATOR_LIMITS,
  isNoopEvent,
  validateAndApplyEvent,
  validateWorldState,
} from './validator';

const EVENT_WORLD_INIT = 'world.init';
const EVENT_WORLD_DELTA = 'world.delta';

interface WorldDeltaPayload {
  readonly source: 'llm' | 'director';
  readonly event: WorldDeltaEvent;
}

/**
 * Pure event-sourced World Service (AD-1, AD-3).
 * Never caches global mutable world state across branches: state is always projected
 * from the active branch's event log, making cross-branch state leaks structurally impossible.
 */
export class EventSourcedWorldService implements WorldService {
  constructor(
    private readonly db: DbService,
    private readonly scope: PluginScope,
    private readonly limits: ValidatorLimits = DEFAULT_VALIDATOR_LIMITS,
  ) {}

  initWorld(storyId: string, branchId: string, initialState: WorldState): void {
    const errors = validateWorldState(initialState, this.limits);
    if (errors.length > 0) {
      throw new Error(`Invalid initial world state: ${errors.join('; ')}`);
    }

    this.db.appendEvent({
      storyId,
      branchId,
      kind: EVENT_WORLD_INIT,
      payload: cloneWorldState(initialState),
    });
  }

  getWorldState(storyId: string, branchId: string): WorldState {
    const events = this.db.listEvents(storyId, branchId);
    let state: WorldState | null = null;

    for (const evt of events) {
      if (evt.kind === EVENT_WORLD_INIT) {
        state = cloneWorldState(evt.payload as WorldState);
      } else if (evt.kind === EVENT_WORLD_DELTA) {
        if (!state) {
          throw new Error('Encountered world.delta before world.init');
        }
        const payload = evt.payload as WorldDeltaPayload;
        const res = validateAndApplyEvent(state, payload.event, payload.source, this.limits);
        if (!res.ok) {
          throw new Error(`Corrupted event log (${evt.id}): ${res.error}`);
        }
      }
    }

    if (!state) {
      throw new Error(`World not initialized for story "${storyId}" branch "${branchId}"`);
    }
    return state;
  }

  async proposeAndApply(input: ProposeAndApplyInput): Promise<ApplyProposalResult> {
    const mode = input.mode ?? 'strict';

    if (input.events.length > this.limits.maxEventsPerTurn) {
      return {
        ok: false,
        appliedEvents: [],
        errors: [`Too many events in one turn (${input.events.length} > ${this.limits.maxEventsPerTurn})`],
        warnings: [],
      };
    }

    // Let sibling plugins (rules, dice, director, branch guards) inspect or veto before validation
    const hookRes = await this.scope.runHook(
      'world:before_apply',
      { source: input.source, events: [...input.events], mode },
      {
        storyId: input.storyId,
        branchId: input.branchId,
        signal: input.signal,
      },
    );

    if (hookRes.aborted) {
      return {
        ok: false,
        appliedEvents: [],
        errors: [hookRes.reason ?? 'Aborted by world:before_apply hook'],
        warnings: [],
      };
    }

    const workingState = this.getWorldState(input.storyId, input.branchId);
    const preErrors = validateWorldState(workingState, this.limits);
    if (preErrors.length > 0) {
      return {
        ok: false,
        appliedEvents: [],
        errors: [`Pre-state invariant violation: ${preErrors.join('; ')}`],
        warnings: [],
      };
    }

    const errors: string[] = [];
    const warnings: string[] = [];
    const accepted: WorldDeltaEvent[] = [];

    for (let i = 0; i < hookRes.payload.events.length; i++) {
      const raw = hookRes.payload.events[i];
      const snapshotBefore = cloneWorldState(workingState);

      const res = validateAndApplyEvent(workingState, raw, input.source, this.limits);
      if (!res.ok || !res.normalizedEvent) {
        const msg = `event[${i}]: ${res.error ?? 'validation failed'}`;
        if (mode === 'strict') {
          return { ok: false, appliedEvents: [], errors: [msg], warnings };
        }
        warnings.push(msg);
        continue;
      }

      // Skip harmless no-op events without failing or cluttering history (LAE §4.2)
      if (isNoopEvent(snapshotBefore, res.normalizedEvent)) {
        continue;
      }

      // Post-event full state invariant verification (LAE §4.1)
      const postErrors = validateWorldState(workingState, this.limits);
      if (postErrors.length > 0) {
        const msg = `event[${i}] broke state invariant: ${postErrors.join('; ')}`;
        if (mode === 'strict') {
          return { ok: false, appliedEvents: [], errors: [msg], warnings };
        }
        // Revert working state to before this bad event in soft mode
        Object.assign(workingState, snapshotBefore);
        warnings.push(msg);
        continue;
      }

      accepted.push(res.normalizedEvent);
    }

    if (accepted.length > 0) {
      this.db.withTransaction(() => {
        for (const evt of accepted) {
          this.db.appendEvent({
            storyId: input.storyId,
            branchId: input.branchId,
            kind: EVENT_WORLD_DELTA,
            payload: { source: input.source, event: evt } satisfies WorldDeltaPayload,
          });
        }
      });

      await this.scope.emit(
        'world.applied',
        { source: input.source, appliedEvents: accepted },
        { storyId: input.storyId, branchId: input.branchId },
      );
    }

    return { ok: true, appliedEvents: accepted, errors, warnings };
  }
}
