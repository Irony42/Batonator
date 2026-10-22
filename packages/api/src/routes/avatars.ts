import { changeAvatar, memberView, removeAvatar, RULES, type State } from '@batonator/domain';
import { bodyLimit } from 'hono/body-limit';
import type { AvatarStore } from '../avatarStore.ts';
import type { Routes } from './context.ts';

/** Profile photos (#72): each member changes or removes their own, everyone sees them. */
export function avatarRoutes(r: Routes, avatars: AvatarStore) {
  const { api, service, whoAmI, fail, idempotencyKey } = r;

  /** The photo itself. `?v=<hash>` (MemberView.avatar) makes the URL immutable: cached a year. */
  api.get('/members/:id/avatar', (c) => {
    const hash = service.state.members.get(c.req.param('id'))?.avatarHash;
    const photo = hash ? avatars.get(hash) : null;
    if (!hash || !photo) return fail(c, 'NOT_FOUND', 'Pas de photo.');
    const etag = `"${hash}"`;
    c.header('etag', etag);
    c.header(
      'cache-control',
      c.req.query('v') === hash ? 'private, max-age=31536000, immutable' : 'private, no-cache',
    );
    c.header('x-content-type-options', 'nosniff');
    if (c.req.header('if-none-match') === etag) return c.body(null, 304);
    c.header('content-type', photo.contentType);
    return c.body(photo.bytes);
  });

  /** Upload my photo: the raw image as the body, already cropped and reduced by the browser. */
  api.post(
    '/members/:id/avatar',
    // Stops reading past the limit, even without (or with a false) Content-Length.
    bodyLimit({ maxSize: RULES.avatarMaxBytes, onError: (c) => tooLarge(c) }),
    async (c) => {
      const me = whoAmI(c);
      if (!me) return fail(c, 'UNAUTHENTICATED', 'Choisis d’abord qui tu es.');
      if (c.req.param('id') !== me) {
        return fail(c, 'FORBIDDEN', 'Tu ne peux changer que ta propre photo.');
      }
      const bytes = new Uint8Array(await c.req.arrayBuffer());
      if (bytes.byteLength > RULES.avatarMaxBytes) return tooLarge(c);
      const contentType = imageType(bytes);
      if (!contentType) {
        return fail(c, 'UNSUPPORTED_TYPE', 'Cette image n’est ni un JPEG, ni un PNG, ni un WebP.');
      }
      const hash = await sha256(bytes);
      // The bytes first: an event never points to a photo that was not saved.
      avatars.put(hash, contentType, bytes);
      let result;
      try {
        result = service.execute(
          (state, ctx) => changeAvatar(state, me, hash, ctx),
          idempotencyKey(c),
        );
      } finally {
        prune(avatars, service.state);
      }
      if (!result.ok) return fail(c, result.error.code, result.error.message);
      if (result.value.length > 0) {
        const changed = r.created(c, result.value, 'AvatarChanged');
        if ('error' in changed) return changed.error;
      }
      return c.json(memberView(service.state, me));
    },
  );

  /** Back to the initials. The photo is erased. */
  api.delete('/members/:id/avatar', (c) => {
    const me = whoAmI(c);
    if (!me) return fail(c, 'UNAUTHENTICATED', 'Choisis d’abord qui tu es.');
    if (c.req.param('id') !== me) {
      return fail(c, 'FORBIDDEN', 'Tu ne peux retirer que ta propre photo.');
    }
    const result = service.execute((state, ctx) => removeAvatar(state, me, ctx));
    prune(avatars, service.state);
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    return c.json(memberView(service.state, me));
  });

  function tooLarge(c: Parameters<typeof fail>[0]) {
    const kib = Math.round(RULES.avatarMaxBytes / 1024);
    return fail(c, 'TOO_LARGE', `Photo trop lourde (${kib} Ko au plus).`);
  }
}

/** Only the photos members show now: a replaced, removed or never-used upload is erased. */
function prune(avatars: AvatarStore, state: State) {
  const shown = new Set<string>();
  for (const member of state.members.values()) {
    if (member.avatarHash) shown.add(member.avatarHash);
  }
  avatars.prune(shown);
}

/** The real type, from the first bytes; the request's content-type is not trusted. */
export function imageType(bytes: Uint8Array): string | null {
  const starts = (offset: number, ...signature: number[]) =>
    signature.every((byte, i) => bytes[offset + i] === byte);
  if (starts(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (starts(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  // RIFF....WEBP
  if (starts(0, 0x52, 0x49, 0x46, 0x46) && starts(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  return null;
}

async function sha256(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
