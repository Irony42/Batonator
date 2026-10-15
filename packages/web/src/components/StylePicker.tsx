import { chooseBrandStyle, STYLES, useBrandStyle } from '../brands';

/** Pick a visual style for yourself: the whiteboard, or a company's own colours and logo. */
export function StylePicker() {
  const style = useBrandStyle();
  return (
    <div className="style-picker" role="group" aria-labelledby="style-picker-label">
      <span id="style-picker-label">Style</span>
      {STYLES.map((s) => (
        <button
          key={s.id}
          type="button"
          className="chip chip-small"
          aria-pressed={s.id === style.id}
          onClick={() => chooseBrandStyle(s.id)}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
