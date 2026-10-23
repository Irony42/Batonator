// The share card of a Rewind: what a member may post outside the team (docs/adr/0004).
// It copies an allow-list of fields, never the Rewind itself: the duo, the podium and the jokes
// name colleagues, and a card shows only the name of the member who shares it.
import type { Archetype, Rewind, RewindPeriodInfo } from './rewind.ts';

export interface RewindCard {
  name: string;
  period: Pick<RewindPeriodInfo, 'key' | 'kind' | 'label' | 'complete'>;
  received: number;
  rank: number;
  memberCount: number;
  longestStreak: number;
  archetype: { code: Archetype['code']; title: string; line: string };
}

// Neither "tu" nor "il/elle": the line reads the same on one's own card and on a colleague's
// Rewind, without guessing anyone's gender.
const LINES: Record<Archetype['code'], string> = {
  fantome: 'Ni blague, ni vote. Introuvable.',
  sage: 'Pas une seule blague pourrie. Suspect.',
  recidiviste: 'Personne n’a fait pire. Bravo ?',
  eclair: 'Plusieurs blagues pourries le même jour. Quel débit.',
  juge: 'Des notes qui ne pardonnent pas.',
  honnete: 'Auto-dénonciation assumée. Respect.',
  amateur: 'Quelques blagues, rien d’irréparable.',
};

export function archetypeLine(code: Archetype['code']): string {
  return LINES[code];
}

export function rewindCard(r: Rewind): RewindCard {
  return {
    name: r.member.displayName,
    period: {
      key: r.period.key,
      kind: r.period.kind,
      label: r.period.label,
      complete: r.period.complete,
    },
    received: r.me.received,
    rank: r.me.rank,
    memberCount: r.me.memberCount,
    longestStreak: r.longestStreak,
    archetype: {
      code: r.archetype.code,
      title: r.archetype.title,
      line: archetypeLine(r.archetype.code),
    },
  };
}
