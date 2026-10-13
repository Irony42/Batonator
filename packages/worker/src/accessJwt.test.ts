import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAccessKeyCache, verifyAccessJwt } from './accessJwt.ts';

const CONFIG = { teamDomain: 'shortways-batonator.cloudflareaccess.com', aud: 'aud-batonator' };
const NOW = Date.parse('2026-10-13T15:00:00.000Z');

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const encode = (value: unknown) => b64url(new TextEncoder().encode(JSON.stringify(value)));

/** A signing key like Access's, and a fetcher serving its public half. */
async function accessKeys(kid = 'key-1') {
  const pair = (await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  )) as CryptoKeyPair;
  const publicJwk = {
    ...((await crypto.subtle.exportKey('jwk', pair.publicKey)) as JsonWebKey),
    kid,
  };
  const fetcher = vi.fn(async (_teamDomain: string): Promise<(JsonWebKey & { kid?: string })[]> => [
    publicJwk,
  ]);
  const sign = async (payload: Record<string, unknown>, headerKid = kid) => {
    const head = encode({ alg: 'RS256', kid: headerKid, typ: 'JWT' });
    const body = encode(payload);
    const signature = new Uint8Array(
      await crypto.subtle.sign(
        'RSASSA-PKCS1-v1_5',
        pair.privateKey,
        new TextEncoder().encode(`${head}.${body}`),
      ),
    );
    return `${head}.${body}.${b64url(signature)}`;
  };
  return { sign, fetcher };
}

const valid = {
  iss: `https://${CONFIG.teamDomain}`,
  aud: [CONFIG.aud],
  exp: NOW / 1000 + 3600,
  nbf: NOW / 1000 - 10,
  sub: 'uuid-sam',
  email: 'sam@shortways.com',
};

beforeEach(() => clearAccessKeyCache());

describe('verifyAccessJwt', () => {
  it('returns the claims of a genuine token for this application', async () => {
    const { sign, fetcher } = await accessKeys();
    const claims = await verifyAccessJwt(await sign(valid), CONFIG, NOW, fetcher);
    expect(claims).toEqual({ sub: 'uuid-sam', email: 'sam@shortways.com', common_name: undefined });
    expect(fetcher).toHaveBeenCalledWith(CONFIG.teamDomain);
  });

  it('recognises a service token (no person, a common name)', async () => {
    const { sign, fetcher } = await accessKeys();
    const token = await sign({ ...valid, sub: '', email: undefined, common_name: 'abc.access' });
    expect(await verifyAccessJwt(token, CONFIG, NOW, fetcher)).toMatchObject({
      common_name: 'abc.access',
    });
  });

  it('refuses another application, another team, an expired or not-yet-valid token', async () => {
    const { sign, fetcher } = await accessKeys();
    const check = async (payload: Record<string, unknown>) =>
      verifyAccessJwt(await sign(payload), CONFIG, NOW, fetcher);
    expect(await check({ ...valid, aud: ['other-app'] })).toBeNull();
    expect(await check({ ...valid, iss: 'https://evil.cloudflareaccess.com' })).toBeNull();
    expect(await check({ ...valid, exp: NOW / 1000 - 3600 })).toBeNull();
    expect(await check({ ...valid, nbf: NOW / 1000 + 3600 })).toBeNull();
    expect(await check({ ...valid, exp: undefined })).toBeNull();
  });

  it('refuses a token signed with another key or tampered with', async () => {
    const access = await accessKeys();
    const forger = await accessKeys();
    expect(await verifyAccessJwt(await forger.sign(valid), CONFIG, NOW, access.fetcher)).toBeNull();

    const token = await access.sign(valid);
    const [head, , signature] = token.split('.');
    const tampered = `${head}.${encode({ ...valid, email: 'boss@shortways.com' })}.${signature}`;
    expect(await verifyAccessJwt(tampered, CONFIG, NOW, access.fetcher)).toBeNull();
    expect(await verifyAccessJwt('not.a-token', CONFIG, NOW, access.fetcher)).toBeNull();
  });

  it('fetches the keys again when Access rotated them', async () => {
    const { sign, fetcher } = await accessKeys('key-2');
    fetcher.mockResolvedValueOnce([{ kid: 'key-1', kty: 'RSA' }]);
    // First call caches the old set; the unknown kid triggers one refresh.
    expect(await verifyAccessJwt(await sign(valid), CONFIG, NOW, fetcher)).toBeNull();
    expect(await verifyAccessJwt(await sign(valid), CONFIG, NOW, fetcher)).not.toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
