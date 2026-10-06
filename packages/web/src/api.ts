import type {
  BoardRow,
  FeedItem,
  GiveBatonInput,
  JokeView,
  MemberProfile,
  MemberView,
  TopEntry,
  TopPeriod,
} from '@batonator/domain';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions {
  body?: unknown;
  /** Local mode identity, see packages/api/src/identity.ts. */
  memberId?: string | null;
  /** Sends an Idempotency-Key so a retry or a double click creates nothing twice. */
  idempotencyKey?: string;
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  if (options.memberId) headers['x-member-id'] = options.memberId;
  if (options.idempotencyKey) headers['idempotency-key'] = options.idempotencyKey;

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = payload?.error ?? {};
    throw new ApiError(
      response.status,
      error.code ?? 'HTTP',
      error.message ?? 'Le serveur ne répond pas.',
    );
  }
  return payload as T;
}

export const api = {
  members: () => request<MemberView[]>('GET', '/members'),
  addMember: (displayName: string, idempotencyKey: string) =>
    request<MemberView>('POST', '/members', { body: { displayName }, idempotencyKey }),
  board: () => request<BoardRow[]>('GET', '/board'),
  feed: (limit = 15) => request<FeedItem[]>('GET', `/batons?limit=${limit}`),
  baton: (id: string, memberId: string | null) =>
    request<JokeView>('GET', `/batons/${encodeURIComponent(id)}`, { memberId }),
  give: (memberId: string, input: GiveBatonInput, idempotencyKey: string) =>
    request<JokeView>('POST', '/batons', { body: input, memberId, idempotencyKey }),
  undo: (memberId: string, id: string) =>
    request<JokeView>('POST', `/batons/${encodeURIComponent(id)}/undo`, { memberId }),
  rate: (memberId: string, id: string, value: number) =>
    request<JokeView>('PUT', `/batons/${encodeURIComponent(id)}/rating`, {
      body: { value },
      memberId,
    }),
  top: (period: TopPeriod) => request<TopEntry[]>('GET', `/top?period=${period}`),
  member: (id: string, memberId: string | null) =>
    request<MemberProfile>('GET', `/members/${encodeURIComponent(id)}`, { memberId }),
};
