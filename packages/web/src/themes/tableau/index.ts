import '@fontsource/caveat/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import type { ThemeDef } from '../types';
import { card } from './card';

/** The default theme: its colours are styles/tokens.css, its words the default ones. */
export const tableau: ThemeDef = {
  id: 'tableau',
  label: 'Tableau',
  card,
};
