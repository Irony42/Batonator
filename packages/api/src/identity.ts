import type { Context } from 'hono';
import { memberIdForAccount, type Account, type State } from '@batonator/domain';

/** Who is calling, as a member id (null: unknown or not linked yet). */
export type IdentityResolver = (c: Context, state: State) => string | null;

/** Reads the signed-in account of a request, or null if there is none. */
export type AccountReader = (c: Context) => Account | null;

export const MEMBER_HEADER = 'x-member-id';

/**
 * Local mode: NO authentication. The page sends the member id picked in "Qui es-tu ?".
 * Only for a server bound to the developer's own machine.
 */
export const devIdentity: IdentityResolver = (c, state) => {
  const id = c.req.header(MEMBER_HEADER);
  return id && state.members.has(id) ? id : null;
};

export const ACCOUNT_HEADER = 'x-batonator-account';

/**
 * Signed-in mode: the account comes from a header set by a trusted proxy that has already
 * authenticated the user and always overwrites this header (the Cloudflare Worker behind
 * Access). Never expose a server using this reader directly: anyone could forge the header.
 */
export const trustedHeaderAccount: AccountReader = (c) => {
  const raw = c.req.header(ACCOUNT_HEADER);
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === 'object' &&
      value !== null &&
      'accountId' in value &&
      'email' in value &&
      typeof value.accountId === 'string' &&
      typeof value.email === 'string' &&
      value.accountId.trim() &&
      value.email.trim()
    ) {
      return { accountId: value.accountId, email: value.email };
    }
  } catch {
    // Malformed header: treated as no account.
  }
  return null;
};

/**
 * Signed-in mode: set to "1" by the same trusted proxy for a request authenticated without a
 * person (the Access service token of the nightly backup). The proxy removes it otherwise.
 */
export const SERVICE_HEADER = 'x-batonator-service';

export function accountIdentity(read: AccountReader): IdentityResolver {
  return (c, state) => {
    const account = read(c);
    return account ? memberIdForAccount(state, account.accountId) : null;
  };
}
