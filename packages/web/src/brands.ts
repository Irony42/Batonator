import { useEffect, useSyncExternalStore } from 'react';
import { syncThemeColor } from './theme';

// Visual styles ("chartes") anyone can pick for themselves. Each style other than the default is
// a CSS file under src/brands/ whose rules apply under html[data-style='<id>'], light and dark.
// To add one: a CSS file imported in main.tsx, an entry here, its assets under public/brands/<id>/.
export interface BrandStyle {
  id: string;
  label: string;
  /** Logo shown in the top bar: a white logo on the style's own badge colour. */
  logo?: { src: string; alt: string };
}

export const STYLES: readonly BrandStyle[] = [
  { id: 'tableau', label: 'Tableau' },
  {
    id: 'shortways',
    label: 'Shortways',
    logo: { src: '/brands/shortways/logo-blanc.png', alt: 'Shortways' },
  },
];

const DEFAULT = STYLES[0]!;
// index.html applies the stored style before the first paint, with the same key.
const KEY = 'batonator.style';

function stored(): BrandStyle {
  try {
    const id = localStorage.getItem(KEY);
    return STYLES.find((s) => s.id === id) ?? DEFAULT;
  } catch {
    return DEFAULT;
  }
}

// One shared value: the picker (footer) and the logo (top bar) must change together.
let current: BrandStyle | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function snapshot(): BrandStyle {
  current ??= stored();
  return current;
}

export function chooseBrandStyle(id: string) {
  const next = STYLES.find((s) => s.id === id) ?? DEFAULT;
  try {
    localStorage.setItem(KEY, next.id);
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
  current = next;
  listeners.forEach((listener) => listener());
}

export function useBrandStyle(): BrandStyle {
  const style = useSyncExternalStore(subscribe, snapshot);
  useEffect(() => {
    document.documentElement.dataset.style = style.id;
    syncThemeColor();
  }, [style]);
  return style;
}

/** Tests only: forget the value read from storage. */
export function resetBrandStyle(): void {
  current = null;
}
