import { useCallback, useEffect, useState } from 'react';

// Light or dark, chosen in this browser. Without a choice the page follows the system.
// index.html applies the stored choice before the first paint, with the same key.
export type Theme = 'light' | 'dark';

const KEY = 'batonator.theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function stored(): Theme | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function system(): Theme {
  return window.matchMedia?.(DARK_QUERY).matches ? 'dark' : 'light';
}

/** The browser's own bar (mobile) takes the page background of the current theme and style. */
export function syncThemeColor(): void {
  const apply = () => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    if (meta && bg) meta.setAttribute('content', bg);
  };
  apply();
  // On first load the stylesheet may not apply yet (seen in WebKit): read it again once it does.
  if (document.readyState !== 'complete') window.addEventListener('load', apply, { once: true });
}

export function useColorMode() {
  const [choice, setChoice] = useState<Theme | null>(stored);
  const [systemTheme, setSystemTheme] = useState<Theme>(system);

  useEffect(() => {
    const query = window.matchMedia?.(DARK_QUERY);
    if (!query) return;
    const onChange = (event: MediaQueryListEvent) =>
      setSystemTheme(event.matches ? 'dark' : 'light');
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const theme = choice ?? systemTheme;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    syncThemeColor();
  }, [theme]);

  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Storage blocked: the choice lasts until the page reloads.
    }
    setChoice(next);
  }, [theme]);

  return { theme, toggle };
}
