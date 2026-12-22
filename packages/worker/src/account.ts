import { ACCOUNT_HEADER, MEMBER_HEADER, SERVICE_HEADER } from '@batonator/api/identity';
import type { Account } from '@batonator/domain';
import { verifyAccessJwt } from './accessJwt.ts';

/** Hostnames where the local-development identity may be used (wrangler dev). */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export type AccountDecision =
  | { kind: 'user'; account: Account }
  /** Authenticated by Access without a person (service token, e.g. the nightly backup). */
  | { kind: 'service' }
  | { kind: 'denied' };

export interface AccountSettings {
  /** wrangler dev only, honoured on localhost only. */
  devAccountEmail?: string;
  /** Access team domain and application AUD tag: checks Cf-Access-Jwt-Assertion. */
  accessTeamDomain?: string;
  accessAud?: string;
}

export const ACCESS_JWT_HEADER = 'cf-access-jwt-assertion';

/**
 * Who is calling. Cloudflare Access has authenticated every request that reaches the Worker:
 * - `access` (ctx.access) is set when Access protects the Worker through its own integration;
 * - without it, or when it names nobody, the signed token Access always adds
 *   (Cf-Access-Jwt-Assertion) is verified. Only that token can prove the backup service.
 * Anything else is refused, except on localhost with DEV_ACCOUNT_EMAIL (wrangler dev only).
 */
export async function decideAccount(
  request: Request,
  access: CloudflareAccessContext | undefined,
  settings: AccountSettings,
  nowMs: number = Date.now(),
): Promise<AccountDecision> {
  if (access) {
    const identity = await access.getIdentity();
    const email = typeof identity?.email === 'string' ? identity.email : '';
    if (email) {
      // user_uuid is Access's stable id for the person; emails can change.
      const accountId = typeof identity?.user_uuid === 'string' ? identity.user_uuid : email;
      return { kind: 'user', account: { accountId, email } };
    }
    // No email does not prove a service token (over WARP, Access may fill in `aud` only): the
    // signed token below says which one it is.
  }

  const token = request.headers.get(ACCESS_JWT_HEADER);
  if (token && settings.accessTeamDomain && settings.accessAud) {
    const claims = await verifyAccessJwt(
      token,
      { teamDomain: settings.accessTeamDomain, aud: settings.accessAud },
      nowMs,
    );
    if (!claims) return { kind: 'denied' };
    if (!claims.email) return claims.common_name ? { kind: 'service' } : { kind: 'denied' };
    // sub is the same stable user id as ctx.access's user_uuid.
    return {
      kind: 'user',
      account: { accountId: claims.sub || claims.email, email: claims.email },
    };
  }

  if (settings.devAccountEmail && LOCAL_HOSTS.has(new URL(request.url).hostname)) {
    const email = settings.devAccountEmail;
    return { kind: 'user', account: { accountId: `dev:${email}`, email } };
  }
  return { kind: 'denied' };
}

/**
 * The request as the Durable Object sees it: identity headers sent by the browser are removed,
 * the authenticated account (if any) is set, or the service mark of the nightly backup. The
 * Durable Object trusts these headers because only this Worker can reach it.
 */
export function withAccount(request: Request, decision: AccountDecision): Request {
  const headers = new Headers(request.headers);
  headers.delete(ACCOUNT_HEADER);
  headers.delete(MEMBER_HEADER);
  headers.delete(SERVICE_HEADER);
  if (decision.kind === 'user') headers.set(ACCOUNT_HEADER, JSON.stringify(decision.account));
  if (decision.kind === 'service') headers.set(SERVICE_HEADER, '1');
  return new Request(request, { headers });
}
