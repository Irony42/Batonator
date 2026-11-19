import type {
  BoardRow,
  MemberAchievements,
  ShowcaseInput,
  TeamAchievementRow,
  FeedItem,
  JokeCalendar,
  GiveBatonInput,
  GiveStarInput,
  JokeView,
  MemberProfile,
  MemberView,
  Rewind,
  RewindPeriodInfo,
  StarView,
  TimeStats,
  TopEntry,
  TopKind,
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
  /** Sent as is instead of JSON: a profile photo. */
  file?: Blob;
  /** Local mode identity, see packages/api/src/identity.ts. */
  memberId?: string | null;
  /** Sends an Idempotency-Key so a retry or a double click creates nothing twice. */
  idempotencyKey?: string;
}

/**
 * The API never redirects: a redirect is Cloudflare Access sending an expired session to its
 * login page (#82). Followed, it fails as a cross-origin error that reads like a server down.
 */
function sessionExpired(): ApiError {
  return new ApiError(401, 'SESSION_EXPIRED', 'Ta session a expiré.');
}

export function isSessionExpired(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'SESSION_EXPIRED';
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  if (options.file) headers['content-type'] = options.file.type;
  if (options.memberId) headers['x-member-id'] = options.memberId;
  if (options.idempotencyKey) headers['idempotency-key'] = options.idempotencyKey;

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: options.file ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
    redirect: 'manual',
  });
  if (response.type === 'opaqueredirect') throw sessionExpired();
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

/** Who is using the app: local mode (picker) or signed in through Cloudflare Access. */
export type Me =
  | { mode: 'dev'; member: MemberView | null }
  | { mode: 'account'; email: string; member: MemberView | null; claimable: MemberView[] };

/** A member's photo. The hash in the URL makes it immutable: the browser caches it for good. */
export function avatarUrl(memberId: string, hash: string): string {
  return `/api/members/${encodeURIComponent(memberId)}/avatar?v=${hash}`;
}

export const api = {
  me: (memberId: string | null) => request<Me>('GET', '/me', { memberId }),
  /** False once Access lets the session go: checked before signing out (#82). */
  sessionAlive: async () => {
    const response = await fetch('/api/me', { redirect: 'manual' });
    return response.type !== 'opaqueredirect';
  },
  /** "C'est moi": ties the signed-in account to an existing member, for good. */
  claim: (memberId: string) => request<Me>('POST', '/me/link', { body: { memberId } }),
  joinAsMe: (displayName: string, idempotencyKey: string) =>
    request<Me>('POST', '/me/join', { body: { displayName }, idempotencyKey }),
  members: () => request<MemberView[]>('GET', '/members'),
  addMember: (displayName: string, idempotencyKey: string) =>
    request<MemberView>('POST', '/members', { body: { displayName }, idempotencyKey }),
  board: () => request<BoardRow[]>('GET', '/board'),
  feed: (memberId: string | null, limit = 15) =>
    request<FeedItem[]>('GET', `/batons?limit=${limit}`, { memberId }),
  toRate: (memberId: string, limit = 20) =>
    request<FeedItem[]>('GET', `/batons/to-rate?limit=${limit}`, { memberId }),
  baton: (id: string, memberId: string | null) =>
    request<JokeView>('GET', `/batons/${encodeURIComponent(id)}`, { memberId }),
  give: (memberId: string, input: GiveBatonInput, idempotencyKey: string) =>
    request<JokeView>('POST', '/batons', { body: input, memberId, idempotencyKey }),
  undo: (memberId: string, id: string) =>
    request<JokeView>('POST', `/batons/${encodeURIComponent(id)}/undo`, { memberId }),
  /** Secret défense (#83): the author or the giver hides the joke, or reveals it. */
  setSecret: (memberId: string, id: string, secret: boolean) =>
    request<JokeView>('POST', `/batons/${encodeURIComponent(id)}/${secret ? 'hide' : 'reveal'}`, {
      memberId,
    }),
  /** The author or the giver fixes the joke's text or context, within a day. */
  editJoke: (
    memberId: string,
    id: string,
    input: { quote: string; context: string },
    idempotencyKey: string,
  ) =>
    request<JokeView>('PUT', `/batons/${encodeURIComponent(id)}/joke`, {
      body: input,
      memberId,
      idempotencyKey,
    }),
  rate: (memberId: string, id: string, score: number) =>
    request<JokeView>('PUT', `/batons/${encodeURIComponent(id)}/rating`, {
      body: { score },
      memberId,
    }),
  stars: (limit = 5) => request<StarView[]>('GET', `/stars?limit=${limit}`),
  giveStar: (memberId: string, input: GiveStarInput, idempotencyKey: string) =>
    request<StarView>('POST', '/stars', { body: input, memberId, idempotencyKey }),
  undoStar: (memberId: string, id: string) =>
    request<StarView>('POST', `/stars/${encodeURIComponent(id)}/undo`, { memberId }),
  top: (period: TopPeriod, kind: TopKind) =>
    request<TopEntry[]>('GET', `/top?period=${period}&kind=${kind}`),
  rewinds: () =>
    request<{ months: RewindPeriodInfo[]; years: RewindPeriodInfo[] }>('GET', '/rewinds'),
  /** The viewer's Rewind, or a colleague's (`of`) through the link they shared. */
  rewind: (key: string, memberId: string, of?: string) =>
    request<Rewind>(
      'GET',
      `/rewinds/${encodeURIComponent(key)}${of ? `?member=${encodeURIComponent(of)}` : ''}`,
      { memberId },
    ),
  calendar: (member: string | null) =>
    request<JokeCalendar>(
      'GET',
      member ? `/calendar?member=${encodeURIComponent(member)}` : '/calendar',
    ),
  stats: (member: string | null) =>
    request<TimeStats>('GET', member ? `/stats?member=${encodeURIComponent(member)}` : '/stats'),
  /** My profile photo (#72), already cropped and reduced. One key per chosen photo. */
  uploadAvatar: (memberId: string, photo: Blob, idempotencyKey: string) =>
    request<MemberView>('POST', `/members/${encodeURIComponent(memberId)}/avatar`, {
      file: photo,
      memberId,
      idempotencyKey,
    }),
  removeAvatar: (memberId: string) =>
    request<MemberView>('DELETE', `/members/${encodeURIComponent(memberId)}/avatar`, { memberId }),
  achievements: (id: string) =>
    request<MemberAchievements>('GET', `/members/${encodeURIComponent(id)}/achievements`),
  teamAchievements: () => request<TeamAchievementRow[]>('GET', '/achievements'),
  /** My own showcase: the server knows who I am, the body only says what I pin. */
  setShowcase: (memberId: string, showcase: ShowcaseInput, idempotencyKey: string) =>
    request<MemberAchievements>('PUT', '/me/showcase', {
      body: showcase,
      memberId,
      idempotencyKey,
    }),
  member: (id: string, memberId: string | null) =>
    request<MemberProfile>('GET', `/members/${encodeURIComponent(id)}`, { memberId }),
  /** Downloads the CSV export as a file (the identity header rules out a plain link). */
  downloadCsv: async (memberId: string | null) => {
    const response = await fetch('/api/export.csv', {
      headers: memberId ? { 'x-member-id': memberId } : {},
      redirect: 'manual',
    });
    if (response.type === 'opaqueredirect') throw sessionExpired();
    if (!response.ok) throw new ApiError(response.status, 'HTTP', 'Export impossible.');
    const name =
      /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1] ??
      'batonator.csv';
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  },
};
