// Animations of a board. The times are measured in a 30 fps recording of the game; the movements themselves are in
// styles/60-motion.css, which gets its times from here as CSS variables.
import {CELL, inkOf} from './constants.js';
import {drawCat} from './draw/cat.js';
import {picture} from './draw/sprites.js';
import {svgElement} from './svg-element.js';
import {play} from '../sound.js';

// All in milliseconds.
const TRAIL = 300;
const SIT = 80,
  SLIDE = 170; // before the bow: a cat from the floor, a cat that comes out of a box
const BOW = 130;
const TUMBLE = 260,
  TUMBLE_PER_CELL = 90; // deeper holes take longer
const NEXT_FROM_BOX = 270; // between two cats out of the same box
const NEXT_VOICE = 170; // between two meows
const FULL = 300,
  CLOSE = 220; // a full hole shows its 0, then shrinks
const STARS = 1100;
const WIN = 2600;

const STAR_COLOURS = ['#ff8f86', '#8fd0fb', '#b99bf7', '#a4ee86', '#ffffff', '#fb9cdc'];
const STAR_SHAPE = 'M0-15 4.500-5 15-4 7 4 9 15 0 9-9 15-7 4-15-4-4.500-5Z';
const BURST_COLOURS = ['#ffe11a', '#ff5a3c', '#8fe04a'];
const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)');

export class Effects {
  // svg is the board; trails and top are the groups below and above its pieces; area is its viewBox.
  constructor({svg, trails, top, area, id}) {
    Object.assign(this, {svg, trails, top, area, id});
    this.temporary = new Set(); // elements that remove themselves, or go at once with clear()
    this.falls = 0;
    this.lastLanding = 0;
    this.nextVoice = 0;
  }

  clear() {
    this.temporary.forEach(el => el.remove());
    this.temporary.clear();
    this.lastLanding = 0;
  }

  // Runs start() after `wait` and removes the element `duration` later.
  temporarily(el, {wait = 0, duration, start}) {
    this.temporary.add(el);
    if (start) setTimeout(start, wait);
    setTimeout(() => {
      el.remove();
      this.temporary.delete(el);
    }, wait + duration);
  }

  // Are cats still falling into this hole?
  busy(node) {
    return node.landing > performance.now();
  }
  // Time until the last cat on the board has landed.
  remaining() {
    return Math.max(0, this.lastLanding - performance.now());
  }

  // Tints a cell that a hole just left.
  trail([r, c], k) {
    // The white of the game's white holes hardly shows on the floor.
    const strength = k[0] === 'w' ? 0.35 : 0.8;
    const el = svgElement('rect', {
      x: c * CELL + 3,
      y: r * CELL + 3,
      width: 94,
      height: 94,
      rx: 9,
      fill: inkOf(k)[0],
      class: 'trail',
      style: `--strength:${strength}`,
    });
    this.trails.append(el);
    this.temporarily(el, {duration: TRAIL});
  }

  // Shrinks a hole, or anything else that disappears, once no cat is falling into it any more.
  close(node) {
    const wait = this.busy(node) ? node.landing - performance.now() + FULL : 0;
    this.temporarily(node.el, {wait, duration: CLOSE, start: () => node.el.classList.add('gone')});
  }

  // A cat over a hole shuts its eyes, bows and tumbles down. `cat` is an entry of game.fell.
  fall(node, h, {k, r, c, from}) {
    if (!node) return;
    const now = performance.now();
    // Cats taken by one move fall together; cats out of a box wait for the one in front.
    const wait = from ? Math.max(0, (node.nextFromBox ?? 0) - now) : 0;
    if (from) node.nextFromBox = now + wait + NEXT_FROM_BOX;
    let floor = r;
    while (h.cells.some(q => q[0] === floor + 1 && q[1] === c)) floor++;
    const bow = wait + (from ? SLIDE : SIT),
      tumble = bow + BOW,
      duration = TUMBLE + (floor - r) * TUMBLE_PER_CELL;
    const clip = `${this.id}f${this.falls++}`,
      [dy, dx] = from ?? [0, 0];

    const el = svgElement('g', {
      class: 'fall',
      style: `--wait:${wait}ms;--bow:${bow}ms;--tumble:${tumble}ms;--duration:${duration}ms;--depth:${(floor - r + 1) * CELL}px;--from-x:${dx * 80}px;--from-y:${dy * 80}px`,
    });
    el.innerHTML =
      `<clipPath id="${clip}">${insideOf(h.cells)}</clipPath><g clip-path="url(#${clip})"><g transform="translate(${c * CELL} ${r * CELL})">` +
      `<g class="sit"><g>${drawCat({k})}</g></g><g class="bow">${picture('bow-' + k[0])}</g><g class="tumble">${picture('tumble-' + k[0])}</g></g></g>`;
    node.el.append(el);

    node.landing = Math.max(node.landing ?? 0, now + tumble + duration);
    this.lastLanding = Math.max(this.lastLanding, node.landing);
    this.lastCat = k[0];
    const voice = Math.max(now + tumble, this.nextVoice);
    this.nextVoice = voice + NEXT_VOICE;
    this.temporarily(el, {
      wait: tumble,
      duration,
      start: () => {
        play('cat', (voice - now - tumble) / 1000);
        this.stars(node, r, c);
      },
    });
  }

  // A few stars that fly up from a cell of a hole and drop.
  stars(node, r, c) {
    if (reducedMotion?.matches || !this.svg.isConnected) return;
    const hole = new DOMMatrix(getComputedStyle(node.el).transform),
      x = hole.e + c * CELL + 50,
      y = hole.f + r * CELL + 40;
    STAR_COLOURS.toSorted(() => Math.random() - 0.5)
      .slice(0, 4)
      .forEach((fill, i) => {
        const el = svgElement('path', {d: STAR_SHAPE, fill}),
          sideways = (Math.random() - 0.5) * 190,
          up = 260 + Math.random() * 260;
        const frames = Array.from({length: 11}, (_, n) => {
          const t = (n / 10) * (STARS / 1000);
          return {
            transform: `translate(${x + sideways * t}px,${y - up * t + 420 * t * t}px) rotate(${sideways * t}deg) scale(${Math.min(1, 0.35 + t * 2.5)})`,
            opacity: Math.min(0.95, (0.95 * (1.1 - t)) / 0.6),
          };
        });
        this.top.append(el);
        el.animate(frames, {duration: STARS, delay: 120 + i * 60, fill: 'both'});
        this.temporarily(el, {duration: STARS + 400});
      });
  }

  // The board goes dark: GREAT, fireworks, and the last cat jumps for joy.
  win() {
    const [left, top, width, height] = this.area,
      size = Math.min(width, height),
      middle = left + width / 2,
      clip = `${this.id}w`;
    const at = (x, y) => [middle + x * size, top + y * height];
    const frame = `<rect x="${left}" y="${top}" width="${width}" height="${height}" rx="24"`;
    const fireworks = [
      [-0.27, 0.34, 450],
      [0.26, 0.24, 700],
      [-0.1, 0.55, 1150],
      [0.3, 0.6, 1500],
    ]
      .map(([x, y, wait]) => firework(...at(x, y), size, wait))
      .join('');
    const el = svgElement('g', {class: 'win'});
    el.innerHTML =
      `${frame} class="dark"/>${fireworks}<clipPath id="${clip}">${frame}/></clipPath>` +
      `<g clip-path="url(#${clip})"><g transform="translate(${at(0, 0.56)}) scale(${size / 260})"><g class="jump" style="--from:${(height * 170) / size}px"><g transform="translate(-50 -50)">${picture('tumble-' + (this.lastCat ?? 'r'))}</g></g></g></g>` +
      `<g transform="translate(${at(0, 0.19)}) scale(${size / 620})"><text class="num word">GREAT</text></g>`;
    this.top.append(el);
    play('win');
    this.temporarily(el, {duration: WIN});
  }
}

// Clip shape for cats in a hole: open at the top, so that ears stick out, and closed at the lower edge.
function insideOf(cells) {
  const has = (r, c) => cells.some(q => q[0] === r && q[1] === c);
  return cells
    .map(([r, c]) => {
      const x = c * CELL + (has(r, c - 1) ? 0 : 5),
        width = has(r, c + 1) ? 100 : 90,
        height = has(r + 1, c) ? 160 : 152;
      return `<rect x="${x}" y="${r * CELL - 60}" width="${width}" height="${height}"/>`;
    })
    .join('');
}

// A rocket that rises to x, y and bursts there after `wait`.
function firework(x, y, size, wait) {
  const RAYS = 26,
    RISE = 420;
  const rays = Array.from(
    {length: RAYS},
    (_, i) =>
      `<g transform="rotate(${(i * 360) / RAYS + (i % 2) * 5})"><rect class="ray" y="-2.500" width="17" height="5" rx="2.500" fill="${BURST_COLOURS[i % 3]}" style="--wait:${wait}ms;--far:${size * (0.15 + (i % 2) * 0.05)}px"/></g>`,
  ).join('');
  return `<g transform="translate(${x} ${y})">${rays}</g><rect class="rocket" x="${x - 3}" y="${y}" width="6" height="${size * 0.13}" rx="3" fill="#ffe93b" style="--wait:${wait - RISE}ms;--far:${size * 0.5}px"/>`;
}
