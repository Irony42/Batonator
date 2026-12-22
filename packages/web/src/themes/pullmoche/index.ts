import '@fontsource/mountains-of-christmas/700.css';
import './theme.css';
import type { ThemeDef } from '../types';
import { ordinal, ofPeriod } from '../words';
import { card } from './card';
import { scenery } from './scene';

export const pullmoche: ThemeDef = {
  id: 'pullmoche',
  label: 'Pull moche',
  season: { from: '12-01', to: '12-31' },
  words: {
    heroKicker: 'Le Père Fouettard de la blague',
    packProgress: (inPack, nextPack) => `${inPack}/5 vers son ${ordinal(nextPack)} paquet cadeau`,
    packFull: (pack) => `Paquet cadeau complet ! Son ${ordinal(pack)}, sous le sapin.`,
    heroEmpty: 'Rien sous le sapin : personne n’a encore de bâton. Ça ne va pas durer.',
    rankingTitle: 'La liste des pas sages',
    streakTitle: 'Guirlande en cours',
    streakUnit: (days) => (days > 1 ? 'jours allumés' : 'jour allumé'),
    streakRecord: (days) => `Plus longue guirlande : ${days} ${days > 1 ? 'jours' : 'jour'}`,
    rewindTitle: 'Bêtisier',
    rewindReady: (period) => `Ton bêtisier ${ofPeriod(period)} est prêt`,
    rewindIdle: 'Tes plus belles blagues pourries, en bêtisier.',
    rewindCta: 'Ouvrir le paquet',
    recentTitle: 'Tout juste tombés',
    starsTitle: 'Les étoiles du sapin',
    giveKicker: 'Qui passe sur la liste des pas sages ?',
    packCompleteTitle: 'Hotte pleine !',
    packCompleteLine: (name, count) =>
      `${name} remplit sa hotte : ${count} bâtons au compteur. Ho ho ho.`,
    packCompleteClose: 'Ho ho ho',
  },
  card,
  scenery,
};
