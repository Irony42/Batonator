// Test helpers shared by the domain tests. Not exported from the package entry point.
import { apply, emptyState, type State } from './state.ts';
import type { CommandContext, Result } from './commands.ts';
import type { DomainEvent } from './events.ts';

export const T0 = new Date('2026-10-06T09:00:00.000Z');

/** A deterministic clock and id generator. */
export function fakeContext(start: Date = T0) {
  let now = start.getTime();
  let seq = 0;
  const ctx: CommandContext & { advance: (ms: number) => void } = {
    get now() {
      return new Date(now);
    },
    newId: () => `id-${String(++seq).padStart(6, '0')}`,
    advance: (ms: number) => {
      now += ms;
    },
  };
  return ctx;
}

/** Holds state and the log the way the API service does, for tests. */
export function harness(start?: Date) {
  const ctx = fakeContext(start);
  const state: State = emptyState();
  const log: DomainEvent[] = [];
  const run = (result: Result<DomainEvent[]>): DomainEvent[] => {
    if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
    for (const event of result.value) {
      apply(state, event);
      log.push(event);
    }
    return result.value;
  };
  return { ctx, state, log, run };
}
