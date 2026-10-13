import { DurableObject } from 'cloudflare:workers';
import { createApp } from '@batonator/api/app';
import { durableSqlite } from '@batonator/api/durable-sqlite';
import { trustedHeaderAccount } from '@batonator/api/identity';
import { BatonatorService } from '@batonator/api/service';
import { SqlEventStore } from '@batonator/api/sql-event-store';
import type { Env } from './index.ts';

/**
 * The team's board: one Durable Object, one SQLite database, one in-memory projection.
 * Requests are handled one at a time, like the Node server: the same service and routes run here.
 */
export class Board extends DurableObject<Env> {
  private readonly app: ReturnType<typeof createApp>;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const store = new SqlEventStore(durableSqlite(ctx.storage));
    const service = new BatonatorService(store, { now: () => new Date() }, () =>
      crypto.randomUUID(),
    );
    this.app = createApp({ service, account: trustedHeaderAccount });
  }

  override fetch(request: Request): Response | Promise<Response> {
    return this.app.fetch(request);
  }
}
