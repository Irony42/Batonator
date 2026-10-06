const GROUP_WIDTH = 46;
const HEIGHT = 34;

/** Tally marks: four strokes, the fifth crosses them. */
export function Tally({ count }: { count: number }) {
  const groups = Math.ceil(count / 5);
  const width = Math.max(groups * GROUP_WIDTH, 1);
  return (
    <svg
      className="tally"
      viewBox={`0 0 ${width} ${HEIGHT}`}
      width={width}
      height={HEIGHT}
      role="img"
      aria-label={count === 1 ? '1 bâton' : `${count} bâtons`}
    >
      {Array.from({ length: groups }, (_, g) => {
        const strokes = Math.min(5, count - g * 5);
        const x0 = g * GROUP_WIDTH + 4;
        return (
          <g key={g} data-testid="tally-group">
            {Array.from({ length: Math.min(strokes, 4) }, (_, i) => (
              <line
                key={i}
                className="tally-stroke"
                x1={x0 + i * 8 + 1}
                y1={4 + (i % 2)}
                x2={x0 + i * 8 - 1}
                y2={30 - (i % 2)}
              />
            ))}
            {strokes === 5 && (
              <line className="tally-stroke tally-cross" x1={x0 - 5} y1={25} x2={x0 + 30} y2={9} />
            )}
          </g>
        );
      })}
    </svg>
  );
}
