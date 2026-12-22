import { ofPeriod, ordinal, type Words } from '../words';

export const words: Partial<Words> = {
  heroKicker: 'L’expert en raccourcis douteux',
  packProgress: (inPack, nextPack) => `Étape ${inPack}/5 de son ${ordinal(nextPack)} parcours`,
  packFull: (pack) => `Parcours terminé ! C’est son ${ordinal(pack)}.`,
  rankingTitle: 'Le taux d’adoption',
  streakTitle: 'Sans interruption',
  streakUnit: (days) => (days > 1 ? 'jours en service' : 'jour en service'),
  streakRecord: (days) => `Record de disponibilité : ${days} ${days > 1 ? 'jours' : 'jour'}`,
  rewindTitle: 'Visite guidée',
  rewindReady: (period) => `Ta visite ${ofPeriod(period)} est prête`,
  rewindIdle: 'Tes blagues pourries, étape par étape.',
  rewindCta: 'Démarrer',
  recentTitle: 'Fraîchement déployées',
  starsTitle: 'Incidents remarquables',
  giveKicker: 'Un incident à signaler ?',
  packCompleteTitle: 'Parcours terminé\u00a0!',
  packCompleteLine: (name, count) => `${name} a suivi toutes les étapes : ${count} bâtons.`,
  packCompleteClose: 'Terminer la visite',
};

/** Under the logo on the cover: one line per weekday, Sunday first. */
const LINES = [
  'Blagues disponibles 7 jours sur 7. Hélas.',
  'Nouvelle semaine, nouveau parcours guidé vers la blague pourrie.',
  'Le plus court chemin vers une blague pourrie.',
  'Besoin d’aide pour rire ? C’est normal, vu la blague.',
  'Blague détectée. Assistance en route.',
  'On ne déploie pas le vendredi. On plaisante.',
  'Pas de support le week-end. Des blagues, si.',
] as const;

export function openingLine(date: Date): string {
  return LINES[date.getDay()]!;
}
