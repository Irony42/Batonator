import { describe, expect, it } from 'vitest';
import { decideAccount, withAccount } from './account.ts';

const PROD = new URL('https://batonator.shortways.workers.dev/api/me');
const LOCAL = new URL('http://localhost:8787/api/me');

function access(identity: Record<string, unknown> | undefined): CloudflareAccessContext {
  return { aud: 'aud-tag', getIdentity: async () => identity as CloudflareAccessIdentity };
}

describe('decideAccount', () => {
  it('uses the stable Access user id, not the email', async () => {
    const decision = await decideAccount(
      PROD,
      access({ email: 'sam@shortways.com', user_uuid: 'uuid-sam' }),
      undefined,
    );
    expect(decision).toEqual({
      kind: 'user',
      account: { accountId: 'uuid-sam', email: 'sam@shortways.com' },
    });
  });

  it('treats an Access request without a person as a service (backup token)', async () => {
    expect(await decideAccount(PROD, access(undefined), undefined)).toEqual({ kind: 'service' });
    expect(await decideAccount(PROD, access({ common_name: 'backup' }), undefined)).toEqual({
      kind: 'service',
    });
  });

  it('refuses a request that did not go through Access', async () => {
    expect(await decideAccount(PROD, undefined, undefined)).toEqual({ kind: 'denied' });
  });

  it('accepts the development account on localhost only', async () => {
    expect(await decideAccount(LOCAL, undefined, 'dev@example.com')).toEqual({
      kind: 'user',
      account: { accountId: 'dev:dev@example.com', email: 'dev@example.com' },
    });
    expect(await decideAccount(PROD, undefined, 'dev@example.com')).toEqual({ kind: 'denied' });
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
          'content-type': 'application/json',
        },
        body: '{}',
      });
    const sam = { accountId: 'uuid-sam', email: 'sam@shortways.com' };
    const forwarded = withAccount(forged(), { kind: 'user', account: sam });
    expect(JSON.parse(forwarded.headers.get('x-batonator-account')!)).toEqual(sam);
    expect(forwarded.headers.has('x-member-id')).toBe(false);
    expect(forwarded.headers.get('content-type')).toBe('application/json');

    const service = withAccount(forged(), { kind: 'service' });
    expect(service.headers.has('x-batonator-account')).toBe(false);
  });
});
