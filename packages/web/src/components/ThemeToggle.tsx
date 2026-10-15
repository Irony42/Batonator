import { useTheme } from '../theme';

/** Light / dark switch. A constant name with aria-pressed reads unambiguously. */
export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label="Thème sombre"
      aria-pressed={dark}
      title={dark ? 'Passer en thème clair' : 'Passer en thème sombre'}
      onClick={toggle}
    >
      <span aria-hidden="true">{dark ? '☾' : '☀'}</span>
    </button>
  );
}
