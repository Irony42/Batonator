import { availableThemes, chooseTheme, useTheme } from '../themes';

/** Pick a theme for yourself; it stays in this browser. Seasonal ones only in their season. */
export function ThemePicker() {
  const theme = useTheme();
  return (
    <div className="theme-picker" role="group" aria-labelledby="theme-picker-label">
      <span id="theme-picker-label">Thème</span>
      {availableThemes().map((t) => (
        <button
          key={t.id}
          type="button"
          className="chip chip-small"
          aria-pressed={t.id === theme.id}
          onClick={() => chooseTheme(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
