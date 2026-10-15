// What each theme may say in its own voice: tile titles, taglines, the celebration.
// Functional labels never change with the theme (« Mettre un bâton », the rating labels, the
// navigation): screen readers, tests and habits rely on them.
export interface Words {
  /** Above the leader's name on the home page. */
  heroKicker: string;
  /** Progress towards the leader's next pack of five, e.g. « 3/5 vers son 2e paquet ». */
  packProgress: (inPack: number, nextPack: number) => string;
  /** When nobody has a bâton yet. */
  heroEmpty: string;
  rankingTitle: string;
  streakTitle: string;
  /** Days in the current streak, e.g. « jours de suite ». */
  streakUnit: (days: number) => string;
  streakRecord: (days: number) => string;
  rewindTitle: string;
  rewindReady: (period: string) => string;
  rewindIdle: string;
  rewindCta: string;
  toRateTitle: string;
  toRateEmpty: string;
  recentTitle: string;
  /** Small line above the give form's title. */
  giveKicker: string;
  /** The moment a teammate's fifth bâton (tenth, fifteenth…) crosses the pack. */
  packCompleteTitle: string;
  packCompleteLine: (name: string, count: number) => string;
  packCompleteClose: string;
}

export const TABLEAU_WORDS: Words = {
  heroKicker: 'Le roi de la blague pourrie',
  packProgress: (inPack, nextPack) => `${inPack}/5 vers son ${nextPack}e paquet`,
  heroEmpty: 'Personne n’a encore de bâton. Ça ne va pas durer.',
  rankingTitle: 'Le classement',
  streakTitle: 'Série en cours',
  streakUnit: (days) => (days > 1 ? 'jours de suite' : 'jour'),
  streakRecord: (days) => `Record : ${days} ${days > 1 ? 'jours' : 'jour'}`,
  rewindTitle: 'Rewind',
  rewindReady: (period) => `Ton Rewind de ${period} est prêt`,
  rewindIdle: 'Tes mois de blagues pourries, en diapos.',
  rewindCta: 'Découvrir',
  toRateTitle: 'À noter',
  toRateEmpty: 'Rien à noter : tu es à jour.',
  recentTitle: 'Derniers bâtons',
  giveKicker: 'Qui a encore frappé ?',
  packCompleteTitle: 'Paquet complet !',
  packCompleteLine: (name, count) => `${name} vient de recevoir son ${count}e bâton. On barre !`,
  packCompleteClose: 'Bien joué (ou pas)',
};
