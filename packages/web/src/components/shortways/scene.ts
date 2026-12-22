import filigree from '../../themes/shortways/filigree.svg';
import { SPACING, buildNetwork, nearest, shortestWay, waysFrom, type Knot } from './network';

export interface NetworkOptions {
  night: boolean;
  /** One still picture, nothing moves. */
  still: boolean;
}

interface Point {
  x: number;
  y: number;
}

/** What the network is plugged into: the page's tiles and panels. */
interface Stop {
  el: HTMLElement;
  /** In the page's coordinates: the plug, on the top edge. */
  x: number;
  y: number;
  /** The knot it hangs from, and how much of the wire is drawn. */
  knot: number;
  wire: number;
}

/** A light on its way from the logo to a tile. */
interface Signal {
  stop: Stop;
  way: number[];
  /** Seconds before it leaves, then the way done, in pixels. */
  wait: number;
  done: number;
}

interface Pulse extends Point {
  age: number;
}

const STOPS = '.bento > .tile, .content > .panel, .stack > .panel, .deck';
const MAX_SCALE = 2;
const SPEED = 980;
const TRAIL = 190;
const BRAND = '82 197 247';
const DEEP = '56 171 221';
const NAVY = '44 74 140';

const INKS = {
  day: { line: `rgb(${DEEP} / 0.3)`, ring: `rgb(${BRAND})`, light: NAVY, paper: '#ffffff' },
  night: {
    line: `rgb(${BRAND} / 0.3)`,
    ring: `rgb(${DEEP})`,
    light: BRAND,
    paper: '#0f141a',
  },
};

function contextOf(canvas: HTMLCanvasElement) {
  return canvas.getContext('2d');
}

function fit(canvas: HTMLCanvasElement): number {
  const scale = Math.min(MAX_SCALE, window.devicePixelRatio || 1);
  canvas.width = Math.ceil(window.innerWidth * scale);
  canvas.height = Math.ceil(window.innerHeight * scale);
  return scale;
}

/** A knot as the logo draws them: a tilted ring, a full heart in the big ones. */
function ring(
  ctx: CanvasRenderingContext2D,
  at: Point,
  knot: Pick<Knot, 'r' | 'hub' | 'phase'>,
  ink: string,
  paper: string | null,
  grow = 1,
) {
  const r = knot.r * grow;
  ctx.beginPath();
  ctx.ellipse(at.x, at.y, r, r * 0.86, knot.phase, 0, Math.PI * 2);
  if (paper) {
    ctx.fillStyle = paper;
    ctx.fill();
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1.6, r * 0.34);
  ctx.stroke();
  if (!knot.hub) return;
  ctx.beginPath();
  ctx.ellipse(at.x, at.y, r * 0.45, r * 0.4, knot.phase, 0, Math.PI * 2);
  ctx.fillStyle = ink;
  ctx.fill();
}

/**
 * The network behind the page: rings and links that drift, plugged into the tiles. Lights leave the
 * logo and take the shortest way to a tile: to each of them when the page comes in, to the one
 * under the pointer, to one or another now and then.
 */
export function startNetwork(
  canvas: HTMLCanvasElement,
  { night, still }: NetworkOptions,
): { tour: () => void; stop: () => void } {
  const ctx = contextOf(canvas);
  if (!ctx) return { tour: () => {}, stop: () => {} };
  const ink = INKS[night ? 'night' : 'day'];
  const pointer: Point = { x: -999, y: -999 };
  let scale = fit(canvas);
  let built = [window.innerWidth, window.innerHeight] as const;
  let knots = buildNetwork(window.innerWidth, window.innerHeight, 529);
  let places: Point[] = knots.map((knot) => ({ ...knot.home }));
  let warmth = knots.map(() => 0);
  let stops: Stop[] = [];
  let signals: Signal[] = [];
  let pulses: Pulse[] = [];
  let scrolled = window.scrollY;
  let time = 0;
  let next = 6;

  /** The logo, where every way starts. */
  function source(): number {
    const box = document.querySelector('.brand')?.getBoundingClientRect();
    return nearest(knots, box ? { x: box.x + 60, y: box.bottom } : { x: 0, y: 0 }, 1)[0]!;
  }

  function measure() {
    const known = new Map(stops.map((stop) => [stop.el, stop]));
    const { scrollX, scrollY } = window;
    scrolled = scrollY;
    stops = [...document.querySelectorAll<HTMLElement>(STOPS)].map((el, i) => {
      const box = el.getBoundingClientRect();
      const x = box.x + scrollX + box.width * (i % 2 ? 0.72 : 0.3);
      const y = box.y + scrollY;
      const stop = known.get(el) ?? { el, x, y, knot: -1, wire: still ? 1 : 0 };
      return Object.assign(stop, { x, y });
    });
    signals = signals.filter(({ stop }) => stops.includes(stop));
  }

  /** On a scroll the page moves over the network: a plug takes the closest knot again. */
  function plug(stop: Stop) {
    const at = { x: stop.x, y: stop.y - scrolled };
    if (at.y < -60 || at.y > window.innerHeight + 60) return;
    const far =
      stop.knot < 0
        ? Infinity
        : Math.hypot(places[stop.knot]!.x - at.x, places[stop.knot]!.y - at.y);
    const above = knots
      .map((knot, i) => ({
        i,
        d: Math.hypot(knot.home.x - at.x, (knot.home.y - at.y) * (knot.home.y > at.y ? 3 : 1)),
      }))
      .reduce((a, b) => (b.d < a.d ? b : a));
    if (above.i !== stop.knot && above.d < far * 0.6) {
      stop.knot = above.i;
      stop.wire = still ? 1 : 0;
    }
  }

  function send(stop: Stop, wait = 0) {
    if (stop.knot < 0 || signals.some((signal) => signal.stop === stop)) return;
    signals.push({ stop, way: shortestWay(knots, source(), stop.knot), wait, done: 0 });
  }

  function arrive({ el, x, y }: Stop) {
    pulses.push({ x, y: y - scrolled, age: 0 });
    el.animate?.(
      [
        { outline: `3px solid rgb(${BRAND} / 0.9)`, outlineOffset: '0px' },
        { outline: `3px solid rgb(${BRAND} / 0)`, outlineOffset: '9px' },
      ],
      { duration: 700, easing: 'ease-out' },
    );
  }

  function line(a: Point, b: Point) {
    ctx!.beginPath();
    ctx!.moveTo(a.x, a.y);
    ctx!.lineTo(b.x, b.y);
    ctx!.stroke();
  }

  /** The lit end of the way done so far, fading behind. */
  function drawSignal(signal: Signal): boolean {
    const { stop, way, done } = signal;
    const route = [...way.map((i) => places[i]!), { x: stop.x, y: stop.y - scrolled }];
    let start = 0;
    for (let i = 1; i < route.length; i += 1) {
      const a = route[i - 1]!;
      const b = route[i]!;
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const from = Math.max(0, done - TRAIL - start) / length;
      const to = Math.min(1, (done - start) / length);
      if (from < 1 && to > 0) {
        const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        const tail = at(from);
        const head = at(to);
        const glow = ctx!.createLinearGradient(tail.x, tail.y, head.x + 0.01, head.y);
        const strength = (t: number) => Math.max(0, 1 - (done - start - t * length) / TRAIL);
        glow.addColorStop(0, `rgb(${ink.light} / ${strength(from)})`);
        glow.addColorStop(1, `rgb(${ink.light} / ${strength(to)})`);
        ctx!.strokeStyle = glow;
        ctx!.lineWidth = 3;
        line(tail, head);
        if (to < 1) {
          ctx!.fillStyle = `rgb(${ink.light})`;
          ctx!.beginPath();
          ctx!.arc(head.x, head.y, 4, 0, Math.PI * 2);
          ctx!.fill();
        }
      }
      if (i < route.length - 1 && Math.abs(done - start - length) < 40) warmth[way[i]!] = 1;
      start += length;
    }
    return done < start;
  }

  function draw(dt: number) {
    const c = ctx!;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, window.innerWidth, window.innerHeight);
    c.lineCap = 'round';
    knots.forEach(({ home, phase }, i) => {
      const place = places[i]!;
      const pull = Math.max(0, 1 - Math.hypot(home.x - pointer.x, home.y - pointer.y) / 210);
      place.x = home.x + Math.sin(time * 0.35 + phase) * 9 + (pointer.x - home.x) * pull * 0.16;
      place.y = home.y + Math.cos(time * 0.28 + phase * 2) * 9 + (pointer.y - home.y) * pull * 0.16;
      warmth[i] = Math.max(pull * 0.8, warmth[i]! - dt * 1.4);
    });

    c.strokeStyle = ink.line;
    c.lineWidth = 1.5;
    knots.forEach(({ links }, i) => {
      for (const j of links) if (j > i) line(places[i]!, places[j]!);
    });
    for (const stop of stops) {
      plug(stop);
      if (stop.knot < 0) continue;
      stop.wire = Math.min(1, stop.wire + dt * 2.2);
      const from = places[stop.knot]!;
      const to = { x: stop.x, y: stop.y - scrolled };
      c.strokeStyle = ink.line;
      c.lineWidth = 1.5;
      line(from, {
        x: from.x + (to.x - from.x) * stop.wire,
        y: from.y + (to.y - from.y) * stop.wire,
      });
    }
    // To the pointer, from the knots around it.
    for (const i of nearest(knots, pointer, 3)) {
      const reach = 1 - Math.hypot(places[i]!.x - pointer.x, places[i]!.y - pointer.y) / 210;
      if (reach <= 0) continue;
      c.strokeStyle = `rgb(${ink.light} / ${reach * 0.6})`;
      line(places[i]!, pointer);
    }

    signals = signals.filter((signal) => {
      signal.wait -= dt;
      if (signal.wait > 0) return true;
      signal.done += dt * SPEED;
      const going = drawSignal(signal);
      if (!going) arrive(signal.stop);
      return going;
    });

    knots.forEach((knot, i) => {
      ring(c, places[i]!, knot, ink.ring, ink.paper, 1 + warmth[i]! * 0.3);
      if (warmth[i]! > 0.02) {
        c.globalAlpha = warmth[i]!;
        ring(c, places[i]!, knot, `rgb(${ink.light})`, null, 1 + warmth[i]! * 0.3);
        c.globalAlpha = 1;
      }
    });
    for (const stop of stops) {
      if (stop.wire < 1) continue;
      ring(
        c,
        { x: stop.x, y: stop.y - scrolled - 5 },
        { r: 7, hub: false, phase: 0 },
        ink.ring,
        ink.paper,
      );
    }
    pulses = pulses.filter((pulse) => {
      pulse.age += dt * 1.5;
      if (pulse.age >= 1) return false;
      c.strokeStyle = `rgb(${ink.light} / ${1 - pulse.age})`;
      c.lineWidth = 3 * (1 - pulse.age) + 0.5;
      c.beginPath();
      c.arc(pulse.x, pulse.y - 5, 7 + pulse.age * 26, 0, Math.PI * 2);
      c.stroke();
      return true;
    });
  }

  let frame = 0;
  let last = 0;
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    time += dt;
    if (time > next && stops.length > 0) {
      next = time + 4 + Math.random() * 3;
      send(stops[Math.floor(Math.random() * stops.length)]!);
    }
    draw(dt);
  }

  const onScroll = () => {
    scrolled = window.scrollY;
    if (still) draw(0);
  };
  const onResize = () => {
    const [w, h] = built;
    scale = fit(canvas);
    // A phone's address bar comes and goes with the scroll: the network stays put.
    if (window.innerWidth === w && Math.abs(window.innerHeight - h) < SPACING) {
      if (still) draw(0);
      return;
    }
    built = [window.innerWidth, window.innerHeight];
    knots = buildNetwork(window.innerWidth, window.innerHeight, 529);
    places = knots.map((knot) => ({ ...knot.home }));
    warmth = knots.map(() => 0);
    stops = [];
    signals = [];
    measure();
    if (still) draw(0);
  };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  };
  const onOver = (event: PointerEvent) => {
    const el = (event.target as Element).closest?.(STOPS);
    const stop = stops.find((s) => s.el === el);
    if (stop && !el!.contains(event.relatedTarget as Node | null)) send(stop);
  };

  measure();
  // The page changes under the network: another screen, a longer list, a photo that loads.
  const watch = setInterval(() => {
    const before = stops.map(({ x, y }) => `${x} ${y}`).join();
    measure();
    if (still && before !== stops.map(({ x, y }) => `${x} ${y}`).join()) draw(0);
  }, 400);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);
  if (still) {
    draw(0);
  } else {
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('pointerover', onOver);
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  return {
    /** The guided tour: a light to each tile, one after the other. */
    tour() {
      measure();
      for (const stop of stops) plug(stop);
      stops.forEach((stop, i) => send(stop, 0.25 + i * 0.12));
    },
    stop() {
      cancelAnimationFrame(frame);
      clearInterval(watch);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('pointerover', onOver);
    },
  };
}

/** The « o » of the logo, in fractions of its picture. */
const RING = { x: 0.271, y: 0.433 };
const IRIS = 0.95;

/**
 * The charter's cover over the page: brand blue, its icons in filigree, and a white network that
 * spreads from the logo by the shortest ways. `open` turns the « o » into an iris on the page.
 */
export function startCover(
  canvas: HTMLCanvasElement,
  logo: HTMLElement,
  onOpen: () => void,
): { open: () => void; stop: () => void } {
  const ctx = contextOf(canvas);
  if (!ctx) return { open: onOpen, stop: () => {} };
  const scale = fit(canvas);
  const w = window.innerWidth;
  const h = window.innerHeight;
  // Its place in the layout: on the screen it is still growing.
  const box = new DOMRect(logo.offsetLeft, logo.offsetTop, logo.offsetWidth, logo.offsetHeight);
  const eye = { x: box.x + box.width * RING.x, y: box.y + box.height * RING.y };
  const knots = buildNetwork(w, h, 63);
  const heart = nearest(knots, eye, 1)[0]!;
  knots[heart]!.home = eye;
  const { far } = waysFrom(knots, heart);
  const furthest = Math.max(...far);
  /** The logo and its line keep their clear space: nothing is drawn across it. */
  const clear = {
    left: box.left - 34,
    right: box.right + 34,
    top: box.top - 34,
    bottom: box.bottom + h * 0.17,
  };
  function crosses(a: Point, b: Point): boolean {
    for (let t = 0; t <= 1; t += 0.05) {
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      if (x > clear.left && x < clear.right && y > clear.top && y < clear.bottom) return true;
    }
    return false;
  }
  let icons: CanvasPattern | null = null;
  const picture = new Image();
  picture.onload = () => {
    icons = ctx.createPattern(picture, 'repeat');
  };
  picture.src = filigree;

  let frame = 0;
  let began = 0;
  let opened = 0;
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    began ||= now;
    const t = (now - began) / 1000;
    const c = ctx!;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = `rgb(${BRAND})`;
    c.fillRect(0, 0, w, h);
    if (icons) {
      icons.setTransform(new DOMMatrix().translate(-t * 14, -t * 9).rotate(-8));
      c.globalAlpha = Math.min(0.34, t);
      c.fillStyle = icons;
      c.fillRect(0, 0, w, h);
      c.globalAlpha = 1;
    }

    const reached = (1 - (1 - Math.min(1, t / 1.5)) ** 2) * furthest * 1.05;
    c.lineCap = 'round';
    c.lineWidth = 1.8;
    c.strokeStyle = 'rgb(255 255 255 / 0.75)';
    knots.forEach((knot, i) => {
      for (const j of knot.links) {
        if (far[j]! <= far[i]! || crosses(knot.home, knots[j]!.home)) continue;
        const to = knots[j]!.home;
        const length = Math.hypot(to.x - knot.home.x, to.y - knot.home.y);
        const part = Math.min(1, (reached - far[i]!) / length);
        if (part <= 0) continue;
        c.beginPath();
        c.moveTo(knot.home.x, knot.home.y);
        c.lineTo(
          knot.home.x + (to.x - knot.home.x) * part,
          knot.home.y + (to.y - knot.home.y) * part,
        );
        c.stroke();
      }
    });
    knots.forEach((knot, i) => {
      const age = Math.min(1, (reached - far[i]!) / 160);
      if (age <= 0 || crosses(knot.home, knot.home)) return;
      const pop = 1.25 * (1 + Math.sin(age * Math.PI) * 0.45) * age;
      ring(c, knot.home, knot, '#ffffff', `rgb(${BRAND})`, pop);
    });

    if (!opened) return;
    // A frame may carry a time from before the click that opened.
    const part = Math.min(1, Math.max(0, now - opened) / 1000 / IRIS);
    const reach = Math.hypot(Math.max(eye.x, w - eye.x), Math.max(eye.y, h - eye.y)) + 60;
    const r = 6 + (part < 0.5 ? 4 * part ** 3 : 1 - (2 - 2 * part) ** 3 / 2) * reach;
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000000';
    c.beginPath();
    c.arc(eye.x, eye.y, r, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    for (const [width, colour] of [
      [34, `rgb(${DEEP})`],
      [16, '#ffffff'],
    ] as const) {
      c.lineWidth = width;
      c.strokeStyle = colour;
      c.beginPath();
      c.arc(eye.x, eye.y, r, 0, Math.PI * 2);
      c.stroke();
    }
    if (part === 1) {
      cancelAnimationFrame(frame);
      onOpen();
    }
  }
  frame = requestAnimationFrame(draw);
  return {
    open() {
      opened ||= performance.now();
    },
    stop() {
      cancelAnimationFrame(frame);
    },
  };
}
