import '@fontsource/archivo-black/400.css';
import './theme.css';
import type { ThemeDef } from '../types';
import { card } from './card';
import { scenery } from './scene';

export const brutal: ThemeDef = {
  id: 'brutal',
  label: 'Néo-brutal',
  words: {
    heroKicker: 'LE ROI DE LA BLAGUE POURRIE',
    packFull: (pack) => `PAQUET N° ${pack} COMPLET. ON BARRE.`,
    rankingTitle: 'LE CLASSEMENT',
    streakTitle: 'SÉRIE EN COURS',
    rewindTitle: 'REWIND',
    rewindCta: 'DÉCOUVRIR',
    recentTitle: 'DERNIERS BÂTONS',
    starsTitle: 'PIRES EXPLOITS',
    giveKicker: 'BALANCE TON POTE',
    packCompleteTitle: 'PAQUET COMPLET !',
    packCompleteLine: (name, count) => `${name} passe à ${count} bâtons. On barre, on tamponne.`,
    packCompleteClose: 'OK, BIEN NOTÉ',
  },
  scenery,
  card,
};
