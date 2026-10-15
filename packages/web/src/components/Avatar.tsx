import type { MemberView } from '@batonator/domain';

// Six marker colours, each with white initials above 4.5:1 in both themes.
const COLOURS = ['#2357c6', '#b03a8c', '#1d7f63', '#a35a00', '#6b4fc2', '#c0392b'];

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
export function avatarColor(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLOURS[hash % COLOURS.length]!;
}

/** Initials on a coloured disc. Decoration: always shown next to the member's name. */
export function Avatar({ member, size = 'm' }: { member: MemberView; size?: 's' | 'm' }) {
  return (
    <span
      className={`avatar avatar-${size}`}
      aria-hidden="true"
      style={{ background: avatarColor(member.id) }}
    >
      {initials(member.displayName)}
    </span>
  );
}
