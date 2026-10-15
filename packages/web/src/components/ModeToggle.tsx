import { useColorMode } from '../colorMode';

/** Light / dark switch. A constant name with aria-pressed reads unambiguously. */
export function ModeToggle() {
  const { theme, toggle } = useColorMode();
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label="Mode sombre"
      aria-pressed={dark}
      title={dark ? 'Passer en mode clair' : 'Passer en mode sombre'}
      onClick={toggle}
    >
      <span aria-hidden="true">{dark ? '☾' : '☀'}</span>
    </button>
  );
}
