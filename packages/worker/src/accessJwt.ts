// Verifies the token Cloudflare Access adds to every request it lets through
// (Cf-Access-Jwt-Assertion), whatever way Access is set up in front of the Worker.
// https://developers.cloudflare.com/cloudflare-one/identity/authorization-cookie/validating-json/

export interface AccessConfig {
  /** e.g. "shortways-batonator.cloudflareaccess.com" */
  teamDomain: string;
  /** The Access application's "Application Audience (AUD) Tag". */
  aud: string;
}

export interface AccessClaims {
  /** Stable id of the person; empty for a service token. */
  sub?: string;
  email?: string;
  /** Set for a service token (its Client ID). */
  common_name?: string;
}

interface Jwk extends JsonWebKey {
  kid?: string;
}

type KeyFetcher = (teamDomain: string) => Promise<Jwk[]>;

const CLOCK_SKEW_S = 60;
const KEYS_TTL_MS = 10 * 60_000;
const keyCache = new Map<string, { keys: Jwk[]; fetchedAt: number }>();

const fetchKeys: KeyFetcher = async (teamDomain) => {
  const res = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`Access certs: HTTP ${res.status}`);
  return ((await res.json()) as { keys: Jwk[] }).keys;
};

/** The token's claims if it is genuine, for this application and still valid; null otherwise. */
export async function verifyAccessJwt(
  token: string,
  config: AccessConfig,
  nowMs: number,
  fetcher: KeyFetcher = fetchKeys,
): Promise<AccessClaims | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [rawHeader, rawPayload, rawSignature] = parts as [string, string, string];
  const header = decodeJson(rawHeader) as { alg?: string; kid?: string } | null;
  const payload = decodeJson(rawPayload) as
    (AccessClaims & { iss?: string; aud?: string | string[]; exp?: number; nbf?: number }) | null;
  if (!header || !payload || header.alg !== 'RS256' || !header.kid) return null;

  const jwk = await keyFor(header.kid, config.teamDomain, nowMs, fetcher);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const signed = new TextEncoder().encode(`${rawHeader}.${rawPayload}`);
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    base64UrlBytes(rawSignature),
    signed,
  );
  if (!valid) return null;

  const now = nowMs / 1000;
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (payload.iss !== `https://${config.teamDomain}`) return null;
  if (!audiences.includes(config.aud)) return null;
  if (typeof payload.exp !== 'number' || payload.exp + CLOCK_SKEW_S < now) return null;
  if (typeof payload.nbf === 'number' && payload.nbf - CLOCK_SKEW_S > now) return null;
  return { sub: payload.sub, email: payload.email, common_name: payload.common_name };
}

async function keyFor(
  kid: string,
  teamDomain: string,
  nowMs: number,
  fetcher: KeyFetcher,
): Promise<Jwk | undefined> {
  const cached = keyCache.get(teamDomain);
  const fresh = cached && nowMs - cached.fetchedAt < KEYS_TTL_MS;
  const found = fresh ? cached.keys.find((k) => k.kid === kid) : undefined;
  if (found) return found;
  // Unknown key or stale cache: Access rotates its keys, fetch them again once.
  const keys = await fetcher(teamDomain);
  keyCache.set(teamDomain, { keys, fetchedAt: nowMs });
  return keys.find((k) => k.kid === kid);
}

function decodeJson(part: string): unknown {
  try {
    return JSON.parse(new TextDecoder().decode(base64UrlBytes(part)));
  } catch {
    return null;
  }
}

function base64UrlBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

/** Tests only: forget cached keys. */
export function clearAccessKeyCache(): void {
  keyCache.clear();
}
