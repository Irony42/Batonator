import type { Context } from 'hono';
import type { State } from '@batonator/domain';

/**
 * Who is calling. Local mode has NO authentication: the page sends the member id chosen in
 * the "Qui es-tu ?" picker. When hosting is decided, replace devIdentity with a resolver that
 * validates a Cloudflare Access or Entra ID token and maps its stable id to a member.
 */
export type IdentityResolver = (c: Context, state: State) => string | null;

export const MEMBER_HEADER = 'x-member-id';

export const devIdentity: IdentityResolver = (c, state) => {
  const id = c.req.header(MEMBER_HEADER);
  return id && state.members.has(id) ? id : null;
};
