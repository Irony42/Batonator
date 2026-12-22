/** Pixel art: one string per line, a letter per lit pixel. */
export type Sprite = readonly string[];

/** The crowd coming down the margins, two poses each. */
export const INVADERS: readonly (readonly [Sprite, Sprite])[] = [
  [
    [
      '..x.....x..',
      '...x...x...',
      '..xxxxxxx..',
      '.xx.xxx.xx.',
      'xxxxxxxxxxx',
      'x.xxxxxxx.x',
      'x.x.....x.x',
      '...xx.xx...',
    ],
    [
      '..x.....x..',
      'x..x...x..x',
      'x.xxxxxxx.x',
      'xxx.xxx.xxx',
      'xxxxxxxxxxx',
      '.xxxxxxxxx.',
      '..x.....x..',
      '.x.......x.',
    ],
  ],
  [
    [
      '....xxx....',
      '..xxxxxxx..',
      '.xxxxxxxxx.',
      '.x..xxx..x.',
      '.xxxxxxxxx.',
      '...x...x...',
      '..x.xxx.x..',
      '.x.......x.',
    ],
    [
      '....xxx....',
      '..xxxxxxx..',
      '.xxxxxxxxx.',
      '.x..xxx..x.',
      '.xxxxxxxxx.',
      '..xx...xx..',
      '.x..xxx..x.',
      '..x.....x..',
    ],
  ],
  // The groan of whoever hears the joke.
  [
    [
      '..xxxxxxx..',
      '.xxxxxxxxx.',
      'xx..xxx..xx',
      'xxx.xxx.xxx',
      'xxxxxxxxxxx',
      'xxx.....xxx',
      '.x.xxxxx.x.',
      '..xxxxxxx..',
    ],
    [
      '..xxxxxxx..',
      '.xxxxxxxxx.',
      'xx.xxxxx.xx',
      'xx..xxx..xx',
      'xxxx...xxxx',
      'xxx.xxx.xxx',
      '.xxxxxxxxx.',
      '..xxxxxxx..',
    ],
  ],
  // Five bâtons with legs.
  [
    [
      '.x.x.x.x..x',
      '.x.x.x.x.x.',
      '.x.x.x.xx..',
      '.x.x.xxx...',
      '.x.xxx.x...',
      '.xxx.x.x...',
      'xx.x.x.x...',
      '.x......x..',
    ],
    [
      '.x.x.x.x..x',
      '.x.x.x.x.x.',
      '.x.x.x.xx..',
      '.x.x.xxx...',
      '.x.xxx.x...',
      '.xxx.x.x...',
      'xx.x.x.x...',
      '..x....x...',
    ],
  ],
];

export const SHIP: Sprite = [
  '.....x.....',
  '....xxx....',
  '....xxx....',
  '.xxxxxxxxx.',
  'xxxxxxxxxxx',
  'xxxxxxxxxxx',
];

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite,
  x: number,
  y: number,
  pixel: number,
) {
  sprite.forEach((line, row) => {
    for (let from = line.indexOf('x'); from >= 0; from = line.indexOf('x', from)) {
      // One rectangle per run of lit pixels: no seams, fewer calls.
      let to = from;
      while (line[to] === 'x') to += 1;
      ctx.fillRect(x + from * pixel, y + row * pixel, (to - from) * pixel, pixel);
      from = to;
    }
  });
}
