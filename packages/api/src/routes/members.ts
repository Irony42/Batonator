import { z } from 'zod';
import {
  claimableMembers,
  joinMember,
  joinWithAccount,
  linkAccount,
  listMembers,
  memberIdForAccount,
  memberProfile,
  memberView,
  type Account,
} from '@batonator/domain';
import type { Routes } from './context.ts';

const joinBody = z.object({ displayName: z.string() });
const linkBody = z.object({ memberId: z.string().min(1) });

/** The team, and who I am: local picker or signed-in account. */
export function memberRoutes(r: Routes) {
  const { api, service, account, whoAmI, fail, body, idempotencyKey } = r;

  api.get('/members', (c) => c.json(listMembers(service.state)));

  api.get('/members/:id', (c) => {
    const profile = memberProfile(service.state, c.req.param('id'), whoAmI(c));
    return profile ? c.json(profile) : fail(c, 'NOT_FOUND', 'Membre introuvable.');
  });

  /** Who am I? Local mode: the picked member. Signed-in mode: the account and its member. */
  api.get('/me', (c) => {
    if (!account) {
      const memberId = whoAmI(c);
      return c.json({ mode: 'dev', member: memberId ? memberView(service.state, memberId) : null });
    }
    const me = account(c);
    if (!me) return fail(c, 'UNAUTHENTICATED', 'Connexion requise.');
    return c.json(signedIn(me));
  });

  /** "C'est moi": a signed-in newcomer claims an existing member. */
  api.post('/me/link', async (c) => {
    const me = account?.(c);
    if (!account) return fail(c, 'NOT_FOUND', 'Réservé au mode connecté.');
    if (!me) return fail(c, 'UNAUTHENTICATED', 'Connexion requise.');
    const input = await body(c, linkBody);
    if (!input) return fail(c, 'VALIDATION', 'Membre manquant.');
    const result = service.execute((state, ctx) => linkAccount(state, me, input.memberId, ctx));
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    return c.json(signedIn(me));
  });

  /** A signed-in newcomer joins the team under a new name. */
  api.post('/me/join', async (c) => {
    const me = account?.(c);
    if (!account) return fail(c, 'NOT_FOUND', 'Réservé au mode connecté.');
    if (!me) return fail(c, 'UNAUTHENTICATED', 'Connexion requise.');
    const input = await body(c, joinBody);
    if (!input) return fail(c, 'VALIDATION', 'Nom manquant.');
    const result = service.execute(
      (state, ctx) => joinWithAccount(state, me, input, ctx),
      idempotencyKey(c),
    );
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    return c.json(signedIn(me), 201);
  });

  function signedIn(me: Account) {
    const memberId = memberIdForAccount(service.state, me.accountId);
    return {
      mode: 'account',
      email: me.email,
      member: memberId ? memberView(service.state, memberId) : null,
      claimable: memberId ? [] : claimableMembers(service.state),
    };
  }

  api.post('/members', async (c) => {
    if (account) {
      return fail(c, 'FORBIDDEN', 'Pour rejoindre l’équipe, connecte-toi et choisis ton nom.');
    }
    const input = await body(c, joinBody);
    if (!input) return fail(c, 'VALIDATION', 'Nom manquant.');
    const result = service.execute(
      (state, ctx) => joinMember(state, input, ctx),
      idempotencyKey(c),
    );
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    const joined = r.created(c, result.value, 'MemberJoined');
    if ('error' in joined) return joined.error;
    const { memberId, displayName } = joined.event.data;
    return c.json({ id: memberId, displayName }, 201);
  });
}
