import './theme.css';
import type { ThemeDef } from '../types';
import { card } from './card';
import { words } from './words';

export const shortways: ThemeDef = {
  id: 'shortways',
  label: 'Shortways',
  logo: { src: '/brands/shortways/logo-blanc.png', alt: 'Shortways', badge: '#2c4a8c' },
  words,
  card,
};
