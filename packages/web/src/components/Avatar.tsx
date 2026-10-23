import { useState } from 'react';
import type { MemberView } from '@batonator/domain';
import { avatarUrl } from '../api';

// Six colour slots: each theme paints them (--avatar-0 … --avatar-5, --avatar-ink in styles.css).
const SLOTS = 6;

export function initials(name: string): string {
  return name
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toLocaleUpperCase('fr-FR'))
    .join('');
}

/** Stable per member: derived from the id, so a rename keeps the colour. */
export function avatarSlot(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % SLOTS;
}

/**
 * The member's photo (#72), or their initials on a coloured disc. Decoration: always shown next
 * to the member's name, so the image has an empty alt. A photo that does not load (missing after
 * a restore, network) falls back to the initials.
 */
export function Avatar({ member, size = 'm' }: { member: MemberView; size?: 's' | 'm' | 'l' }) {
  const [failed, setFailed] = useState<string | null>(null);
  const photo = member.avatar && failed !== member.avatar ? member.avatar : null;
  const className = `avatar avatar-${size} avatar-c${avatarSlot(member.id)}`;
  return (
    <span className={photo ? `${className} avatar-photo` : className} aria-hidden="true">
      {photo ? (
        <img
          src={avatarUrl(member.id, photo)}
          alt=""
          decoding="async"
          onError={() => setFailed(photo)}
        />
      ) : (
        initials(member.displayName)
      )}
    </span>
  );
}
