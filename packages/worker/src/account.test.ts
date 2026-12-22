import { describe, expect, it, vi } from 'vitest';
import { verifyAccessJwt } from './accessJwt.ts';
import { decideAccount, withAccount } from './account.ts';

vi.mock('./accessJwt.ts', () => ({ verifyAccessJwt: vi.fn() }));
const verified = vi.mocked(verifyAccessJwt);

const PROD_URL = 'https://batonator.shortways.workers.dev/api/me';
const prod = (headers: Record<string, string> = {}) => new Request(PROD_URL, { headers });
const local = () => new Request('http://localhost:8787/api/me');
const ACCESS = { accessTeamDomain: 'shortways-batonator.cloudflareaccess.com', accessAud: 'aud' };

function access(identity: Record<string, unknown> | undefined): CloudflareAccessContext {
  return { aud: 'aud-tag', getIdentity: async () => identity as CloudflareAccessIdentity };
}

describe('decideAccount with ctx.access', () => {
  it('uses the stable Access user id, not the email', async () => {
    const decision = await decideAccount(
      prod(),
      access({ email: 'sam@shortways.com', user_uuid: 'uuid-sam' }),
      {},
    );
    expect(decision).toEqual({
      kind: 'user',
      account: { accountId: 'uuid-sam', email: 'sam@shortways.com' },
    });
  });

  // Over WARP, Access may fill in `aud` only: no email does not mean no person.
  it('never takes a missing identity for the backup service', async () => {
    expect(await decideAccount(prod(), access(undefined), ACCESS)).toEqual({ kind: 'denied' });
    expect(await decideAccount(prod(), access({ name: 'Sam' }), ACCESS)).toEqual({
      kind: 'denied',
    });
  });

  it('lets the signed token decide when the identity has no email', async () => {
    const withToken = prod({ 'cf-access-jwt-assertion': 'signed.access.token' });
    verified.mockResolvedValueOnce({ common_name: 'abc.access' });
    expect(await decideAccount(withToken, access(undefined), ACCESS)).toEqual({ kind: 'service' });
    verified.mockResolvedValueOnce({ sub: 'uuid-sam', email: 'sam@shortways.com' });
    expect(await decideAccount(withToken, access(undefined), ACCESS)).toEqual({
      kind: 'user',
      account: { accountId: 'uuid-sam', email: 'sam@shortways.com' },
    });
  });
});

describe('decideAccount with the Access token (Cf-Access-Jwt-Assertion)', () => {
  const withToken = prod({ 'cf-access-jwt-assertion': 'signed.access.token' });

  it('accepts a verified person, keyed by the stable sub', async () => {
    verified.mockResolvedValueOnce({ sub: 'uuid-sam', email: 'sam@shortways.com' });
    expect(await decideAccount(withToken, undefined, ACCESS)).toEqual({
      kind: 'user',
      account: { accountId: 'uuid-sam', email: 'sam@shortways.com' },
    });
    expect(verified).toHaveBeenCalledWith(
      'signed.access.token',
      { teamDomain: ACCESS.accessTeamDomain, aud: 'aud' },
      expect.any(Number),
    );
  });

  it('accepts a verified service token, refuses an invalid token', async () => {
    verified.mockResolvedValueOnce({ common_name: 'abc.access' });
    expect(await decideAccount(withToken, undefined, ACCESS)).toEqual({ kind: 'service' });
    verified.mockResolvedValueOnce(null);
    expect(await decideAccount(withToken, undefined, ACCESS)).toEqual({ kind: 'denied' });
  });

  it('refuses a token when the Access settings are missing', async () => {
    expect(await decideAccount(withToken, undefined, {})).toEqual({ kind: 'denied' });
  });
});

describe('decideAccount without Access', () => {
  it('refuses a request that did not go through Access', async () => {
    expect(await decideAccount(prod(), undefined, ACCESS)).toEqual({ kind: 'denied' });
  });

  it('accepts the development account on localhost only', async () => {
    expect(await decideAccount(local(), undefined, { devAccountEmail: 'dev@example.com' })).toEqual(
      {
        kind: 'user',
        account: { accountId: 'dev:dev@example.com', email: 'dev@example.com' },
      },
    );
    expect(await decideAccount(prod(), undefined, { devAccountEmail: 'dev@example.com' })).toEqual({
      kind: 'denied',
    });
  });
});

describe('withAccount', () => {
  it('replaces any identity header sent by the browser', () => {
    const forged = () =>
      new Request('https://batonator.example/api/batons', {
        method: 'POST',
        headers: {
          'x-batonator-account': JSON.stringify({ accountId: 'someone-else', email: 'x@y.z' }),
          'x-member-id': 'someone-else',
          'x-batonator-service': '1',
          'content-type': 'application/json',
        },
        body: '{}',
      });
    const sam = { accountId: 'uuid-sam', email: 'sam@shortways.com' };
    const forwarded = withAccount(forged(), { kind: 'user', account: sam });
    expect(JSON.parse(forwarded.headers.get('x-batonator-account')!)).toEqual(sam);
    expect(forwarded.headers.has('x-member-id')).toBe(false);
    // Only the Worker marks the backup service (#83): a member cannot claim it.
    expect(forwarded.headers.has('x-batonator-service')).toBe(false);
    expect(forwarded.headers.get('content-type')).toBe('application/json');

    const service = withAccount(forged(), { kind: 'service' });
    expect(service.headers.has('x-batonator-account')).toBe(false);
    expect(service.headers.get('x-batonator-service')).toBe('1');
  });
});
