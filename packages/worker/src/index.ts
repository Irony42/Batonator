import { decideAccount, withAccount } from './account.ts';
import { Board } from './board.ts';

export { Board };

export interface Env {
  BOARD: DurableObjectNamespace<Board>;
  /** wrangler dev only (`--var DEV_ACCOUNT_EMAIL:…`), honoured on localhost only. */
  DEV_ACCOUNT_EMAIL?: string;
}

/** One board for the whole team. */
const BOARD_NAME = 'shortways';

/**
 * Only /api/* reaches this code (assets.run_worker_first); the web app is served as static
 * assets. Cloudflare Access sits in front of everything.
 */
export default {
  async fetch(request, env, ctx): Promise<Response> {
    const decision = await decideAccount(new URL(request.url), ctx.access, env.DEV_ACCOUNT_EMAIL);
    if (decision.kind === 'denied') {
      return Response.json(
        { error: { code: 'UNAUTHENTICATED', message: 'Accès réservé à l’équipe.' } },
        { status: 403 },
      );
    }
    const board = env.BOARD.get(env.BOARD.idFromName(BOARD_NAME));
    return board.fetch(withAccount(request, decision));
  },
} satisfies ExportedHandler<Env>;
