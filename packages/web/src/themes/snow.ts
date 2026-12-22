/** Snowflakes, scattered the same way on every card. */
export function snow(w: number, h: number, fill: string): string {
  return Array.from({ length: 36 }, (_, i) => {
    const cx = ((i * 7919) % 997) / 997;
    const cy = ((i * 6271) % 991) / 991;
    const r = 4 + (i % 4) * 2;
    return `<circle cx="${(cx * w).toFixed(0)}" cy="${(80 + cy * (h - 160)).toFixed(0)}" r="${r}" fill="${fill}" opacity="0.14"/>`;
  }).join('');
}
