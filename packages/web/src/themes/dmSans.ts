// DM Sans, the plain text of several themes: its styles for the page, its files for the card.
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/dm-sans/800.css';
import dmSans500 from '@fontsource/dm-sans/files/dm-sans-latin-500-normal.woff2?url';
import dmSans700 from '@fontsource/dm-sans/files/dm-sans-latin-700-normal.woff2?url';
import type { CardFont } from './types';

export const dmSans: CardFont = { family: 'DM Sans', weight: 500, width: 0.56, url: dmSans500 };
export const dmSansBold: CardFont = { family: 'DM Sans', weight: 700, width: 0.6, url: dmSans700 };
