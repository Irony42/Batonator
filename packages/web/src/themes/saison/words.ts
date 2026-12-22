import type { SeasonName } from '../../season';
import { ofPeriod, ordinal, type Words } from '../words';

export const SEASON_TITLES: Record<SeasonName, string> = {
  printemps: 'Le printemps',
  ete: 'L’été',
  automne: 'L’automne',
  hiver: 'L’hiver',
};

/** An old saying for each month, more or less, from January. */
const SAYINGS = [
  'Blague de janvier réchauffe le clavier.',
  'À la Chandeleur, crêpe ou blague, la première est toujours ratée.',
  'En mars, blague au soleil, public sous la pluie.',
  'En avril, ne te découvre pas d’un fil… de discussion.',
  'En mai, blague comme il te plaît.',
  'Juin bien fleuri, blague bien pourrie.',
  'Blague de juillet, coup de soleil assuré.',
  'En août, il pleut des étoiles. Et des blagues.',
  'En septembre, on rentre. Les blagues aussi.',
  'Blague d’octobre tombe avant les feuilles.',
  'En novembre, les blagues se ramassent à la pelle.',
  'Noël au balcon, blagues au tison.',
];

export function sayingOf(date: Date): string {
  return SAYINGS[date.getMonth()]!;
}

const days = (n: number) => `${n} ${n > 1 ? 'jours' : 'jour'}`;

export const WORDS: Record<SeasonName, Partial<Words>> = {
  printemps: {
    heroKicker: 'La plus belle plante de l’équipe',
    packProgress: (inPack, nextPack) => `${inPack}/5 avant son ${ordinal(nextPack)} bouquet`,
    packFull: (pack) => `Bouquet complet ! C’est son ${ordinal(pack)}.`,
    heroEmpty: 'Rien n’a encore poussé. Ça ne va pas durer.',
    rankingTitle: 'Le potager',
    streakTitle: 'Floraison',
    streakUnit: (n) => (n > 1 ? 'jours en fleur' : 'jour en fleur'),
    streakRecord: (n) => `Plus longue floraison : ${days(n)}`,
    rewindTitle: 'Herbier',
    rewindReady: (period) => `Ton herbier ${ofPeriod(period)} est prêt`,
    rewindIdle: 'Tes blagues pourries, séchées entre deux pages.',
    rewindCta: 'Feuilleter',
    recentTitle: 'Fraîches pousses',
    starsTitle: 'Les étoiles des prés',
    giveKicker: 'Qui a semé celle-là ?',
    packCompleteTitle: 'Quel bouquet\u00a0!',
    packCompleteLine: (name, count) => `${name} éclot pour de bon : ${count} bâtons au compteur.`,
    packCompleteClose: 'À vos souhaits',
  },
  ete: {
    heroKicker: 'Le coup de soleil du moment',
    packProgress: (inPack, nextPack) =>
      `${inPack}/5 avant sa ${nextPack === 1 ? '1re' : ordinal(nextPack)} boîte de glaces`,
    packFull: (pack) =>
      `Boîte de glaces complète ! C’est sa ${pack === 1 ? '1re' : ordinal(pack)}.`,
    heroEmpty: 'Calme plat : personne n’a encore de bâton. Ça ne va pas durer.',
    rankingTitle: 'Le château de sable',
    streakTitle: 'Canicule',
    streakUnit: (n) => (n > 1 ? 'jours sans ombre' : 'jour sans ombre'),
    streakRecord: (n) => `Plus longue canicule : ${days(n)}`,
    rewindTitle: 'Cartes postales',
    rewindReady: (period) => `Tes cartes postales ${ofPeriod(period)} sont arrivées`,
    rewindIdle: 'Tes blagues pourries, avec le bonjour des vacances.',
    rewindCta: 'Lire le courrier',
    recentTitle: 'Tout juste échouées',
    starsTitle: 'Les étoiles filantes',
    giveKicker: 'Qui a pris trop de soleil ?',
    packCompleteTitle: 'Et une boîte, une\u00a0!',
    packCompleteLine: (name, count) => `${name} finit ses glaces : ${count} bâtons bien léchés.`,
    packCompleteClose: 'Je reprends un cornet',
  },
  automne: {
    heroKicker: 'La plus grosse citrouille',
    packProgress: (inPack, nextPack) => `${inPack}/5 avant son ${ordinal(nextPack)} fagot`,
    packFull: (pack) => `Fagot complet ! C’est son ${ordinal(pack)}.`,
    heroEmpty: 'Pas une feuille par terre, pas un bâton. Ça ne va pas durer.',
    rankingTitle: 'La récolte',
    streakTitle: 'Feuilles mortes',
    streakUnit: (n) => (n > 1 ? 'jours qu’il en tombe' : 'jour qu’il en tombe'),
    streakRecord: (n) => `Plus longue chute : ${days(n)}`,
    rewindTitle: 'Confitures',
    rewindReady: (period) => `Ta confiture ${ofPeriod(period)} est prête`,
    rewindIdle: 'Tes blagues pourries, mises en pots pour l’hiver.',
    rewindCta: 'Ouvrir le pot',
    recentTitle: 'À la pelle',
    starsTitle: 'Les étoiles de la Toussaint',
    giveKicker: 'Qui en a encore laissé tomber une ?',
    packCompleteTitle: 'Fagot complet\u00a0!',
    packCompleteLine: (name, count) => `${name} rentre du bois pour l’hiver : ${count} bâtons.`,
    packCompleteClose: 'Au feu !',
  },
  hiver: {
    heroKicker: 'Celui qui jette un froid',
    packProgress: (inPack, nextPack) =>
      `${inPack}/5 avant sa ${nextPack === 1 ? '1re' : ordinal(nextPack)} avalanche`,
    packFull: (pack) => `Avalanche ! C’est sa ${pack === 1 ? '1re' : ordinal(pack)}.`,
    heroEmpty: 'Neige vierge : personne n’a encore de bâton. Ça ne va pas durer.',
    rankingTitle: 'Le hors-piste',
    streakTitle: 'Coup de froid',
    streakUnit: (n) => (n > 1 ? 'jours sous zéro' : 'jour sous zéro'),
    streakRecord: (n) => `Plus long coup de froid : ${days(n)}`,
    rewindTitle: 'Boule à neige',
    rewindReady: (period) => `Ta boule à neige ${ofPeriod(period)} est prête`,
    rewindIdle: 'Tes blagues pourries, à secouer avant de regarder.',
    rewindCta: 'Secouer',
    recentTitle: 'Tombées cette nuit',
    starsTitle: 'Les étoiles des neiges',
    giveKicker: 'Qui vient de jeter un froid ?',
    packCompleteTitle: 'Avalanche\u00a0!',
    packCompleteLine: (name, count) => `${name} dévale la piste : ${count} bâtons, et pas de ski.`,
    packCompleteClose: 'Un chocolat chaud',
  },
};
