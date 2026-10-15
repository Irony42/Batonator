export interface Bar {
  /** Full label, read by screen readers and shown on hover. */
  label: string;
  /** Short label under the bar; empty to skip it (dense charts). */
  short: string;
  value: number;
}

/** Vertical bars, as a list so each bar is announced with its value. */
export function BarChart({ title, bars }: { title: string; bars: Bar[] }) {
  const max = Math.max(0, ...bars.map((b) => b.value));
  return (
    <figure className="chart">
      <figcaption className="chart-title">{title}</figcaption>
      <ol
        className="bars"
        aria-label={title}
        style={{ gridTemplateColumns: `repeat(${bars.length}, 1fr)` }}
      >
        {bars.map((bar) => {
          const peak = max > 0 && bar.value === max;
          const name = `${bar.label} : ${bar.value} ${bar.value > 1 ? 'bâtons' : 'bâton'}${peak ? ', le plus' : ''}`;
          return (
            <li
              key={bar.label}
              className={`bar${peak ? ' is-max' : ''}`}
              aria-label={name}
              title={name}
            >
              <span className="bar-track" aria-hidden="true">
                {peak && <span className="bar-peak">pic</span>}
                <span
                  className="bar-fill"
                  style={{ height: `${max ? Math.round((bar.value / max) * 100) : 0}%` }}
                />
              </span>
              <span className="bar-label" aria-hidden="true">
                {bar.short}
              </span>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
