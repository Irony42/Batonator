import type { MemberView } from '@batonator/domain';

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

/** Initials on a coloured disc. Decoration: always shown next to the member's name. */
export function Avatar({ member, size = 'm' }: { member: MemberView; size?: 's' | 'm' }) {
  return (
    <span className={`avatar avatar-${size} avatar-c${avatarSlot(member.id)}`} aria-hidden="true">
      {initials(member.displayName)}
    </span>
  );
}
