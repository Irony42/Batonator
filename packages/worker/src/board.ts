import { DurableObject } from 'cloudflare:workers';
import { createApp } from '@batonator/api/app';
import { durableSqlite } from '@batonator/api/durable-sqlite';
import { trustedHeaderAccount } from '@batonator/api/identity';
import { BatonatorService } from '@batonator/api/service';
import { SqlEventStore } from '@batonator/api/sql-event-store';
import { SqlAvatarStore } from '@batonator/api/avatar-store';
import type { Env } from './index.ts';
import { TeamsNotifier } from './teams.ts';

/**
 * The team's board: one Durable Object, one SQLite database, one in-memory projection.
 * Requests are handled one at a time, like the Node server: the same service and routes run here.
 */
export class Board extends DurableObject<Env> {
  private readonly app: ReturnType<typeof createApp>;
  /** Only when the TEAMS_WEBHOOK_URL secret is set (docs/deploy-cloudflare.md). */
  private readonly teams: TeamsNotifier | null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const db = durableSqlite(ctx.storage);
    const store = new SqlEventStore(db);
    const service = new BatonatorService(store, { now: () => new Date() }, () =>
      crypto.randomUUID(),
    );
    this.teams = env.TEAMS_WEBHOOK_URL
      ? new TeamsNotifier({
          webhookUrl: env.TEAMS_WEBHOOK_URL,
          appUrl: env.APP_URL,
          storage: ctx.storage,
          state: () => service.state,
          now: () => Date.now(),
        })
      : null;
    const teams = this.teams;
    this.app = createApp({
      service,
      avatars: new SqlAvatarStore(db),
      account: trustedHeaderAccount,
      onBatonGiven: teams
        ? (batonId) =>
            ctx.waitUntil(
              teams.schedule(batonId).catch((error) => console.error('Teams schedule', error)),
            )
        : undefined,
      onStarGiven: teams
        ? (starId) =>
            ctx.waitUntil(
              teams.scheduleStar(starId).catch((error) => console.error('Teams schedule', error)),
            )
        : undefined,
    });
  }

  override async alarm(): Promise<void> {
    await this.teams?.sendDue();
  }

  override fetch(request: Request): Response | Promise<Response> {
    return this.app.fetch(request);
  }
}
