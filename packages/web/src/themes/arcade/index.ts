import '@fontsource/press-start-2p/400.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import '@fontsource/space-grotesk/400.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';
import './theme.css';
import type { ThemeDef } from '../types';
import { ordinal, ofPeriod } from '../words';
import { card } from './card';
import { scenery } from './scene';

export const arcade: ThemeDef = {
  id: 'arcade',
  label: 'Arcade néon',
  words: {
    heroKicker: 'HIGH SCORE',
    packProgress: (inPack, nextPack) =>
      `${inPack}/5 · encore ${5 - inPack} pour le ${ordinal(nextPack)} paquet`,
    packFull: (pack) => `STAGE CLEAR · ${ordinal(pack)} paquet bouclé`,
    heroEmpty: 'Insérez une pièce : personne n’a encore de bâton.',
    rankingTitle: 'Tableau des scores',
    streakTitle: 'Combo',
    streakUnit: (days) => (days > 1 ? 'jours de suite' : 'jour'),
    streakRecord: (days) => `Meilleur combo : ${days} ${days > 1 ? 'jours' : 'jour'}`,
    rewindTitle: 'Replay',
    rewindReady: (period) => `Le replay ${ofPeriod(period)} est prêt`,
    rewindIdle: 'Tes mois de blagues pourries, en replay.',
    rewindCta: 'Play',
    recentTitle: 'Derniers coups',
    starsTitle: 'Étoiles bonus',
    giveKicker: 'Choisis ton joueur',
    packCompleteTitle: 'STAGE CLEAR',
    packCompleteLine: (name, count) => `${name} boucle un paquet : ${count} bâtons au compteur.`,
    packCompleteClose: 'Continuer',
  },
  scenery,
  card,
};
