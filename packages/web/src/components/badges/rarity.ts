import type { AchievementView } from '@batonator/domain';

/** « 2 sur 8 », or the whole team, or nobody yet. */
export function holdersLabel(holders: number, team: number): string {
  if (holders === 0) return 'Personne pour l’instant';
  if (holders >= team) return 'Toute l’équipe';
  return `${holders} sur ${team}`;
}

/** A quarter of the team or fewer: worth showing off. */
export function isRare(badge: Pick<AchievementView, 'holders'>, team: number): boolean {
  return badge.holders > 0 && badge.holders * 4 <= team;
}

/** The level reached, for a badge with levels: « Niveau 2 · Fagot ». */
export function levelLabel(badge: Pick<AchievementView, 'tier' | 'maxTier' | 'tierName'>) {
  return badge.maxTier > 1 && badge.tier > 0 ? `Niveau ${badge.tier} · ${badge.tierName}` : null;
}

/** Key of what one has: a new level counts as new. */
export function unlockedKeys(achievements: AchievementView[]): string[] {
  return achievements.filter((a) => a.tier > 0).map((a) => `${a.id}:${a.tier}`);
}
