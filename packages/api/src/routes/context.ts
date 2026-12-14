import type { Context, Hono } from 'hono';
import type { z } from 'zod';
import type { DomainError, DomainEvent, EventType, MemberId } from '@batonator/domain';
import type { BatonatorService } from '../service.ts';
import { accountIdentity, devIdentity, SERVICE_HEADER, type AccountReader } from '../identity.ts';

const STATUS: Record<
  DomainError['code'] | 'UNAUTHENTICATED' | 'TOO_LARGE' | 'UNSUPPORTED_TYPE',
  400 | 401 | 403 | 404 | 409 | 413 | 415 | 422 | 429
> = {
  VALIDATION: 422,
  UNKNOWN_MEMBER: 401,
  UNAUTHENTICATED: 401,
  NOT_FOUND: 404,
  FORBIDDEN: 403,
  QUOTA: 429,
  EXPIRED: 409,
  CONFLICT: 409,
  DUPLICATE: 409,
  TOO_LARGE: 413,
  UNSUPPORTED_TYPE: 415,
};

export type ErrorCode = keyof typeof STATUS;

const REUSED_KEY = 'Clé d’idempotence déjà utilisée pour une autre action.';

/** What every group of routes needs: the service, who is asking, and the shared answers. */
export interface Routes {
  api: Hono;
  service: BatonatorService;
  /** Set in signed-in mode only (behind Cloudflare Access). */
  account?: AccountReader;
  whoAmI: (c: Context) => MemberId | null;
  /**
   * The nightly backup (an Access service token). Always true in local mode, which has no
   * authentication at all (docs/adr/0002).
   */
  isBackupService: (c: Context) => boolean;
  fail: (c: Context, code: ErrorCode, message: string) => Response;
  idempotencyKey: (c: Context) => string | undefined;
  /** The parsed JSON body, or null when it does not match the schema. */
  body: <T>(c: Context, schema: z.ZodType<T>) => Promise<T | null>;
  /** The `limit` query parameter, clamped to 1…max. */
  limit: (c: Context, fallback: number, max: number) => number;
  /**
   * The event a creation produced, or a 409. A replayed idempotency key gives back the events of
   * the request that first used it: if that was another kind of request, the key is refused, not
   * misread.
   */
  created: <T extends EventType>(
    c: Context,
    events: DomainEvent[],
    type: T,
  ) => { event: Extract<DomainEvent, { type: T }> } | { error: Response };
  /** Runs a notification hook. The write is already saved: a failing hook never fails it. */
  notify: (hook: ((id: string) => void) | undefined, id: string) => void;
}

export function routes(api: Hono, service: BatonatorService, account?: AccountReader): Routes {
  const identity = account ? accountIdentity(account) : devIdentity;
  const fail = (c: Context, code: ErrorCode, message: string) =>
    c.json({ error: { code, message } }, STATUS[code]);
  return {
    api,
    service,
    account,
    whoAmI: (c) => identity(c, service.state),
    isBackupService: (c) => !account || c.req.header(SERVICE_HEADER) === '1',
    fail,
    idempotencyKey: (c) => c.req.header('idempotency-key') || undefined,
    body: async (c, schema) => {
      const raw = await c.req.json().catch(() => null);
      const parsed = schema.safeParse(raw);
      return parsed.success ? parsed.data : null;
    },
    limit: (c, fallback, max) =>
      Math.min(max, Math.max(1, Number(c.req.query('limit') ?? fallback) || fallback)),
    created: <T extends EventType>(c: Context, events: DomainEvent[], type: T) => {
      const event = events[0];
      return event?.type === type
        ? { event: event as Extract<DomainEvent, { type: T }> }
        : { error: fail(c, 'CONFLICT', REUSED_KEY) };
    },
    notify: (hook, id) => {
      try {
        hook?.(id);
      } catch (error) {
        console.error('Notification hook failed', error);
      }
    },
  };
}
