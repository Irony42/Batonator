// Turns the share card's SVG into a PNG in the browser, then shares it (phone share sheet) or
// downloads it. No library: an SVG drawn on a canvas. An SVG used as an image cannot load
// anything, so the theme's fonts and the logo are inlined as data URLs first.
import type { RewindCard } from '@batonator/domain';
import caveat700 from '@fontsource/caveat/files/caveat-latin-700-normal.woff2?url';
import inter400 from '@fontsource/inter/files/inter-latin-400-normal.woff2?url';
import inter700 from '@fontsource/inter/files/inter-latin-700-normal.woff2?url';
import pressStart400 from '@fontsource/press-start-2p/files/press-start-2p-latin-400-normal.woff2?url';
import silkscreen400 from '@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff2?url';
import spaceGrotesk500 from '@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff2?url';
import spaceGrotesk700 from '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2?url';
import archivoBlack400 from '@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2?url';
import dmSans500 from '@fontsource/dm-sans/files/dm-sans-latin-500-normal.woff2?url';
import dmSans700 from '@fontsource/dm-sans/files/dm-sans-latin-700-normal.woff2?url';
import shrikhand400 from '@fontsource/shrikhand/files/shrikhand-latin-400-normal.woff2?url';
import mountains700 from '@fontsource/mountains-of-christmas/files/mountains-of-christmas-latin-700-normal.woff2?url';
import playfair700 from '@fontsource/playfair-display/files/playfair-display-latin-700-normal.woff2?url';
import bricolage800 from '@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-800-normal.woff2?url';
import { CARD_FORMATS, cardFonts, cardSvg, type CardOptions } from './shareCard';

const FONT_URLS: Record<string, string> = {
  'Caveat 700': caveat700,
  'Inter 400': inter400,
  'Inter 700': inter700,
  'Metropolis 400': '/brands/shortways/fonts/Metropolis-Regular.woff2',
  'Metropolis 700': '/brands/shortways/fonts/Metropolis-Bold.woff2',
  'Metropolis 800': '/brands/shortways/fonts/Metropolis-ExtraBold.woff2',
  'Press Start 2P 400': pressStart400,
  'Silkscreen 400': silkscreen400,
  'Space Grotesk 500': spaceGrotesk500,
  'Space Grotesk 700': spaceGrotesk700,
  'Archivo Black 400': archivoBlack400,
  'DM Sans 500': dmSans500,
  'DM Sans 700': dmSans700,
  'Shrikhand 400': shrikhand400,
  'Bricolage Grotesque 800': bricolage800,
  'Mountains of Christmas 700': mountains700,
  'Playfair Display 700': playfair700,
};

const LOGO_URL = '/brands/shortways/logo-blanc.png';

// Each file is fetched once per page: switching themes back and forth stays instant.
const dataUrls = new Map<string, Promise<string>>();

function dataUrl(url: string): Promise<string> {
  let found = dataUrls.get(url);
  if (!found) {
    found = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`${url}: ${response.status}`);
        return response.blob();
      })
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
          }),
      );
    found.catch(() => dataUrls.delete(url));
    dataUrls.set(url, found);
  }
  return found;
}

async function fontCss(themeId: string): Promise<string> {
  const rules = await Promise.all(
    cardFonts(themeId).map(async (font) => {
      const url = FONT_URLS[`${font.family} ${font.weight}`];
      if (!url) return '';
      const src = (await dataUrl(url)).replace(/^data:[^;,]*/, 'data:font/woff2');
      return `@font-face{font-family:'${font.family}';font-weight:${font.weight};src:url(${src}) format('woff2');}`;
    }),
  );
  return rules.join('');
}

/** The card as a PNG at its full size (1080 px wide). */
export async function renderCard(
  card: RewindCard,
  options: Omit<CardOptions, 'fontCss' | 'logo'>,
): Promise<Blob> {
  const [css, logo] = await Promise.all([
    fontCss(options.themeId),
    options.themeId === 'shortways' ? dataUrl(LOGO_URL) : Promise.resolve(undefined),
  ]);
  const svg = cardSvg(card, { ...options, fontCss: css, logo });
  const { width, height } = CARD_FORMATS[options.format];
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image(width, height);
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas indisponible.');
    context.drawImage(image, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Image impossible à créer.'))),
        'image/png',
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** True where the system share sheet takes files (phones, some desktops). */
export function canShareFiles(): boolean {
  try {
    const probe = new File([''], 'carte.png', { type: 'image/png' });
    return (
      typeof navigator.share === 'function' && navigator.canShare?.({ files: [probe] }) === true
    );
  } catch {
    return false;
  }
}

/** Opens the share sheet. False when the person closed it without sharing. */
export async function shareCard(blob: Blob, fileName: string, text: string): Promise<boolean> {
  const file = new File([blob], fileName, { type: 'image/png' });
  try {
    await navigator.share({ files: [file], title: 'Mon Rewind Batonator', text });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return false;
    throw error;
  }
}

export function downloadCard(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoked later: some browsers start the download after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
