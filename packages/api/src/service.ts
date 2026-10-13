import {
  apply,
  replay,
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
}
