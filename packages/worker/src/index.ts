import { decideAccount, withAccount } from './account.ts';
import { Board } from './board.ts';
import { announceNewYear } from './teams.ts';

export { Board };

export interface Env {
  BOARD: DurableObjectNamespace<Board>;
  /** wrangler dev only (`--var DEV_ACCOUNT_EMAIL:…`), honoured on localhost only. */
  DEV_ACCOUNT_EMAIL?: string;
  /**
   * The team's board (one Durable Object). Changing it opens a NEW, empty board: that is how a
   * restore works (import the last backup into it). The old board stays untouched.
   */
  BOARD_NAME: string;
  /** Access team domain (e.g. "shortways-batonator.cloudflareaccess.com"), set at deploy. */
  ACCESS_TEAM_DOMAIN?: string;
  /** Access application "Application Audience (AUD) Tag", set at deploy. */
  ACCESS_AUD?: string;
  /** Public address of the app, for links sent outside it (Teams). */
  APP_URL: string;
  /** Secret: the Teams workflow webhook. Unset, nothing is posted to Teams (#50). */
  TEAMS_WEBHOOK_URL?: string;
}

/**
 * Only /api/* reaches this code (assets.run_worker_first); the web app is served as static
 * assets. Cloudflare Access sits in front of everything.
 */
export default {
  async fetch(request, env, ctx): Promise<Response> {
    const decision = await decideAccount(request, ctx.access, {
      devAccountEmail: env.DEV_ACCOUNT_EMAIL,
      accessTeamDomain: env.ACCESS_TEAM_DOMAIN,
      accessAud: env.ACCESS_AUD,
    });
    if (decision.kind === 'denied') {
      return Response.json(
        { error: { code: 'UNAUTHENTICATED', message: 'Accès réservé à l’équipe.' } },
        { status: 403 },
      );
    }
    const board = env.BOARD.get(env.BOARD.idFromName(env.BOARD_NAME || 'shortways'));
    return board.fetch(withAccount(request, decision));
  },

  /** The only cron (wrangler.jsonc): the New Year card on 2 January. */
  scheduled(controller, env, ctx): void {
    if (!env.TEAMS_WEBHOOK_URL) return;
    ctx.waitUntil(
      announceNewYear({
        webhookUrl: env.TEAMS_WEBHOOK_URL,
        appUrl: env.APP_URL,
        at: controller.scheduledTime,
      }),
    );
  },
} satisfies ExportedHandler<Env>;
