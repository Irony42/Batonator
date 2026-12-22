import '@fontsource/bricolage-grotesque/700.css';
import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/shrikhand/400.css';
import './theme.css';
import type { ThemeDef } from '../types';
import { ordinal, ofPeriod } from '../words';
import { card } from './card';
import { scenery } from './scene';

export const stickers: ThemeDef = {
  id: 'stickers',
  label: 'Album de stickers',
  words: {
    heroKicker: 'La vedette de l’album',
    packFull: (pack) => `Paquet complet ! Son ${ordinal(pack)}, collé dans l’album.`,
    heroEmpty: 'Album vide : aucun bâton collé. Ça ne va pas durer.',
    rankingTitle: 'L’album de l’équipe',
    streakUnit: (days) => (days > 1 ? 'jours' : 'jour'),
    streakRecord: (days) => `Record de l’album : ${days} ${days > 1 ? 'jours' : 'jour'}`,
    rewindTitle: 'Souvenirs',
    rewindReady: (period) => `Ton album ${ofPeriod(period)} est prêt`,
    rewindIdle: 'Tes plus beaux souvenirs pourris, collés en diapos.',
    rewindCta: 'Feuilleter',
    recentTitle: 'Derniers collés',
    starsTitle: 'Les brillantes',
    giveKicker: 'Colle un bâton',
    packCompleteTitle: 'Paquet complet !',
    packCompleteLine: (name, count) =>
      `${name} vient de coller son ${ordinal(count)} bâton. Validé par le comité.`,
    packCompleteClose: 'Coller dans l’album',
  },
  scenery,
  card,
};
