import '@fontsource/caprasimo/400.css';
import './theme.css';
import type { SeasonName } from '../../season';
import type { ThemeDef } from '../types';
import { cardOf } from './card';
import { WORDS } from './words';

const dress = (season: SeasonName, tag: string) => ({
  tag,
  words: WORDS[season],
  card: cardOf(season),
});

/** One theme, four looks: it follows the seasons by itself, by day (light) and by night (dark). */
export const saison: ThemeDef = {
  id: 'saison',
  label: 'Saison',
  card: cardOf('printemps'),
  seasons: {
    printemps: dress('printemps', 'Printemps'),
    ete: dress('ete', 'Été'),
    automne: dress('automne', 'Automne'),
    hiver: dress('hiver', 'Hiver'),
  },
};
