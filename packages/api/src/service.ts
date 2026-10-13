import {
  apply,
  replay,
  verifyLog,
  type CommandContext,
  type DomainEvent,
  type Result,
  type State,
} from '@batonator/domain';
import type { EventStore } from './sqlEventStore.ts';

export interface Clock {
  now(): Date;
}

/**
 * Holds the in-memory projection and serialises commands: decide → persist → apply.
 * Node runs this synchronously, so no two commands interleave. A command that fails to
 * persist never reaches the projection.
 */
export class BatonatorService {
  readonly store: EventStore;
  private readonly clock: Clock;
  private readonly newId: () => string;
  private current: State;

  constructor(store: EventStore, clock: Clock, newId: () => string) {
    this.store = store;
    this.clock = clock;
    this.newId = newId;
    this.current = replay(store.readAll());
  }

  get state(): State {
    return this.current;
  }

  now(): Date {
    return this.clock.now();
  }

  execute(
    decide: (state: State, ctx: CommandContext) => Result<DomainEvent[]>,
    idempotencyKey?: string,
  ): Result<DomainEvent[]> {
    if (idempotencyKey) {
      const previous = this.store.findByIdempotencyKey(idempotencyKey);
      if (previous.length > 0) return { ok: true, value: previous };
    }
    const result = decide(this.current, { now: this.clock.now(), newId: this.newId });
    if (!result.ok || result.value.length === 0) return result;
    this.store.append(result.value, idempotencyKey);
    for (const event of result.value) apply(this.current, event);
    return result;
  }

  /**
   * One-time migration: loads a whole log into an EMPTY store, in one transaction. The log must
   * replay cleanly first; nothing is written otherwise. Never merges into existing history.
   */
  importLog(events: DomainEvent[]): Result<number> {
    if (this.store.count() > 0) {
      return fail('CONFLICT', 'Import refusé : ce tableau contient déjà des bâtons.');
    }
    if (events.length === 0) return fail('VALIDATION', 'Journal vide.');
    const [problem] = verifyLog(events);
    if (problem) return fail('VALIDATION', `Journal incohérent : ${problem}`);
    this.store.append(events);
    this.current = replay(events);
    return { ok: true, value: events.length };
  }
}

function fail(code: 'CONFLICT' | 'VALIDATION', message: string): Result<never> {
  return { ok: false, error: { code, message } };
}
