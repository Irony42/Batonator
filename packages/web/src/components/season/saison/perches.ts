import { ABOVE, critter, edgeArt } from './edges';
import type { Look } from './looks';
import type { Mote, Pointer } from './weather';
import type { Sprite } from './sprites';

// The page belongs to the season too: snow lies on the tiles, flowers grow along them, leaves and
// petals settle there until the pointer or the wind sends them off. It is an overlay in the page's
// own coordinates, so it scrolls with the tiles; it never takes a click, and assistive tech never
// hears of it.

const PLACES = '.bento > .tile, .topbar, .content > .panel, .deck';

interface Place {
  el: HTMLElement;
  edge: HTMLElement;
  left: number;
  top: number;
  width: number;
  settled: Settled[];
}

interface Settled {
  el: HTMLElement;
  sprite: Sprite;
  size: number;
  /** From the place's left side. */
  x: number;
  turn: number;
  since: number;
}

type Release = (sprite: Sprite, x: number, y: number, size: number, vx: number) => void;

export class Perches {
  private readonly layer = document.createElement('div');
  private places: Place[] = [];
  private next = 0;
  private seeds = 1;
  private critterEl: HTMLElement | null = null;
  /** Read once per update and per scroll: asking for it again and again would lay the page out. */
  private scrollX = 0;
  private scrollY = 0;

  private readonly look: Look;
  private readonly release: Release;

  constructor(look: Look, release: Release) {
    this.look = look;
    this.release = release;
    this.layer.className = 'edges';
    this.layer.setAttribute('aria-hidden', 'true');
    document.body.append(this.layer);
  }

  scroll() {
    this.scrollX = window.scrollX;
    this.scrollY = window.scrollY;
  }

  /** Follows the tiles: they come, go and grow with the data. */
  update() {
    this.scroll();
    const found = new Set(document.querySelectorAll<HTMLElement>(PLACES));
    this.places = this.places.filter((place) => {
      if (found.has(place.el)) return true;
      place.edge.remove();
      return false;
    });
    for (const el of found) {
      // Not the box's width: it changes while the tile rises.
      const width = el.offsetWidth;
      if (width < 60) continue;
      const box = el.getBoundingClientRect();
      const left = box.left + this.scrollX;
      const top = box.top + this.scrollY;
      let place = this.places.find((p) => p.el === el);
      if (!place) {
        const edge = document.createElement('div');
        edge.className = 'edge';
        this.layer.append(edge);
        place = { el, edge, left: NaN, top: NaN, width: 0, settled: [] };
        this.places.push(place);
      }
      if (place.width !== width) {
        place.width = width;
        place.edge.style.width = `${width}px`;
        // How far the critter goes without leaving the tile.
        place.edge.style.setProperty('--walk', `${Math.round(width / 5)}px`);
        place.edge.innerHTML = edgeArt(this.look, width, this.seeds++);
        this.critterEl = el.classList.contains('tile-ranking') ? null : this.critterEl;
        for (const settled of place.settled.splice(0)) settled.el.remove();
      }
      if (place.left !== left || place.top !== top) {
        place.left = left;
        place.top = top;
        place.edge.style.transform = `translate(${left}px, ${top - ABOVE}px)`;
      }
      if (!this.critterEl?.isConnected && el.classList.contains('tile-ranking')) {
        this.critterEl = document.createElement('div');
        this.critterEl.className = `critter critter-${this.look.season}`;
        this.critterEl.innerHTML = `<div class="critter-body">${critter(this.look)}</div>`;
        place.edge.append(this.critterEl);
      }
    }
  }

  /** A leaf or a petal reaches the top of a tile: now and then, it stays there. */
  land(mote: Mote): boolean {
    const { season } = this.look;
    if ((season !== 'automne' && season !== 'printemps') || mote.tried === Infinity) return false;
    const x = mote.x + this.scrollX;
    const y = mote.y + this.scrollY;
    for (const [i, place] of this.places.entries()) {
      const inside = x - place.left;
      if (inside < 16 || inside > place.width - 16 || Math.abs(y - place.top) > 5) continue;
      if (mote.tried === i) return false;
      mote.tried = i;
      const room = Math.ceil(place.width / (season === 'automne' ? 62 : 44));
      if (place.settled.length >= room || Math.random() > 0.42) return false;
      this.settle(place, mote.sprite, inside, mote.size, mote.turn);
      return true;
    }
    return false;
  }

  private settle(place: Place, sprite: Sprite, x: number, size: number, turn: number) {
    const el = document.createElement('canvas');
    el.className = 'perched';
    const shown = Math.min(size, 15);
    el.width = shown * 4;
    el.height = shown * 4;
    const ctx = el.getContext('2d')!;
    ctx.imageSmoothingQuality = 'medium';
    ctx.drawImage(sprite, 0, 0, el.width, el.height);
    el.style.cssText = `left:${x - shown}px;top:${ABOVE - shown * 1.15}px;width:${shown * 2}px;height:${shown * 2}px;rotate:${turn}rad`;
    place.edge.append(el);
    // It lies down, still a little askew.
    const rest = Math.round(turn / Math.PI) * Math.PI + (Math.random() - 0.5) * 1.3;
    requestAnimationFrame(() => (el.style.rotate = `${rest}rad`));
    place.settled.push({ el, sprite, size: shown, x, turn: rest, since: performance.now() });
  }

  /** A few are already there when the page comes in. */
  scatter(sprites: Sprite[]) {
    const { season } = this.look;
    if (season !== 'automne' && season !== 'printemps') return;
    for (const place of this.places) {
      if (place.settled.length) continue;
      const count = Math.round(place.width / 150);
      for (let i = 0; i < count; i += 1) {
        const size = season === 'automne' ? 9 + Math.random() * 6 : 5 + Math.random() * 3.5;
        const sprite = sprites[Math.floor(Math.random() * sprites.length)]!;
        const x = 22 + Math.random() * (place.width - 44);
        this.settle(place, sprite, x, size, Math.random() * 6);
      }
    }
  }

  step(now: number, pointer: Pointer, gust: number) {
    if (now > this.next) {
      this.next = now + 220;
      this.update();
    }
    const stirring = now - pointer.at < 140;
    for (const place of this.places) {
      if (!place.settled.length) continue;
      const y = place.top - this.scrollY;
      const close = stirring && Math.abs(pointer.y - y) < 52;
      if (!close && gust < 130) continue;
      place.settled = place.settled.filter((s) => {
        const x = place.left + s.x - this.scrollX;
        const swept = close && Math.abs(pointer.x - x) < 46;
        const blown = gust > 130 && now - s.since > 2500 && Math.random() < 0.012;
        if (!swept && !blown) return true;
        s.el.remove();
        this.release(s.sprite, x, y - s.size, s.size, swept ? pointer.vx : gust);
        return false;
      });
    }
  }

  dispose() {
    this.layer.remove();
  }
}
