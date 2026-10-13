import { ACCOUNT_HEADER, MEMBER_HEADER } from '@batonator/api/identity';
import type { Account } from '@batonator/domain';

/** Hostnames where the local-development identity may be used (wrangler dev). */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export type AccountDecision =
  | { kind: 'user'; account: Account }
  /** Authenticated by Access without a person (service token, e.g. the nightly backup). */
  | { kind: 'service' }
  | { kind: 'denied' };

/**
 * Who is calling. In production Cloudflare Access has already authenticated the request and
 * `access` is set; without it the request did not go through Access and is refused, except on
 * localhost with DEV_ACCOUNT_EMAIL (wrangler dev only, never set in production).
 */
export async function decideAccount(
  url: URL,
  access: CloudflareAccessContext | undefined,
  devAccountEmail: string | undefined,
): Promise<AccountDecision> {
  if (access) {
    const identity = await access.getIdentity();
    const email = typeof identity?.email === 'string' ? identity.email : '';
    if (!email) return { kind: 'service' };
    // user_uuid is Access's stable id for the person; emails can change.
    const accountId = typeof identity?.user_uuid === 'string' ? identity.user_uuid : email;
    return { kind: 'user', account: { accountId, email } };
  }
  if (devAccountEmail && LOCAL_HOSTS.has(url.hostname)) {
    return {
      kind: 'user',
      account: { accountId: `dev:${devAccountEmail}`, email: devAccountEmail },
    };
  }
  return { kind: 'denied' };
}

/**
 * The request as the Durable Object sees it: identity headers sent by the browser are removed,
 * the authenticated account (if any) is set. The Durable Object trusts this header because only
 * this Worker can reach it.
 */
export function withAccount(request: Request, decision: AccountDecision): Request {
  const headers = new Headers(request.headers);
  headers.delete(ACCOUNT_HEADER);
  headers.delete(MEMBER_HEADER);
  if (decision.kind === 'user') headers.set(ACCOUNT_HEADER, JSON.stringify(decision.account));
  return new Request(request, { headers });
}
