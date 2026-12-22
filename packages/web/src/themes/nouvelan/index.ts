import '@fontsource/cormorant-garamond/600-italic.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/playfair-display/400-italic.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/800.css';
import './theme.css';
import type { ThemeDef } from '../types';
import { ordinal, ofPeriod } from '../words';
import { card } from './card';

export const nouvelan: ThemeDef = {
  id: 'nouvelan',
  label: 'Nouvel an',
  // All January. Dark is « Minuit doré », light is « Champagne ».
  season: { from: '01-01', to: '01-31' },
  welcome: true,
  words: {
    heroKicker: 'Le roi du réveillon',
    packProgress: (inPack, nextPack) => `${inPack}/5 avant son ${ordinal(nextPack)} bouquet`,
    packFull: (pack) => `Bouquet final ! Son ${ordinal(pack)} paquet est complet.`,
    rankingTitle: 'Le palmarès',
    streakTitle: 'Série pétillante',
    streakUnit: (days) => (days > 1 ? 'jours de suite' : 'jour'),
    streakRecord: (days) => `Record : ${days} ${days > 1 ? 'jours' : 'jour'}`,
    rewindTitle: 'Rétro',
    rewindReady: (period) => `Ta rétro ${ofPeriod(period)} est prête`,
    rewindIdle: 'Tes blagues pourries, avant de tourner la page.',
    rewindCta: 'Revoir',
    recentTitle: 'Les dernières perles',
    starsTitle: 'Les étoiles du réveillon',
    giveKicker: 'Qui commence l’année en beauté ?',
    packCompleteTitle: 'Bouquet final !',
    packCompleteLine: (name, count) => `${name} sabre le champagne : ${count} bâtons au compteur.`,
    packCompleteClose: 'Santé !',
  },
  card,
};
