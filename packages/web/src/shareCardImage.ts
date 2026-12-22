// Turns the share card's SVG into a PNG in the browser, then shares it (phone share sheet) or
// downloads it. No library: an SVG drawn on a canvas. An SVG used as an image cannot load
// anything, so the theme's fonts and the logo are inlined as data URLs first.
import type { RewindCard } from '@batonator/domain';
import { CARD_FORMATS, cardFonts, cardSvg, cardTheme, type CardOptions } from './shareCard';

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
      const src = (await dataUrl(font.url)).replace(/^data:[^;,]*/, 'data:font/woff2');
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
  const logoUrl = cardTheme(options.themeId).logo?.src;
  const [css, logo] = await Promise.all([
    fontCss(options.themeId),
    logoUrl ? dataUrl(logoUrl) : undefined,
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
