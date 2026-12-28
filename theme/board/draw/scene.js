// Puts a whole board together.
import {CELL} from '../constants.js';
import {Game} from '../game.js';
import {hooks, boxKind} from '../pieces/index.js';
import {drawCat, held} from './cat.js';
import {drawHole} from './hole.js';
import {outline} from './shapes.js';

// Everything on the board that can move or change, from the lowest to the topmost: [key, svg, x, y].
// The first letter of the key tells what it is: h hole, c cat, b box. The number after it is its place in the board data.
export function items(game, id) {
  const b = game.b;
  return [
    ...b.holes.flatMap((h, i) => (h.gone ? [] : [['h' + i, drawHole(h, id + i), h.c * CELL, h.r * CELL]])),
    ...hooks('extras').flatMap(extras => extras(b, {cat: drawCat})),
    ...b.cats.flatMap((q, i) => (q.gone ? [] : [['c' + i, drawCat(q), q.c * CELL, q.r * CELL]])),
    ...b.boxes.map((q, i) => {
      const kind = boxKind(q),
        [dr, dc] = kind.offset(q);
      return ['b' + i, kind.drawBox(q, {cat: drawCat, held}), (q.c + dc) * CELL, (q.r + dr) * CELL];
    }),
  ];
}

// What the pieces draw on the floor itself. It never changes.
export const ground = board =>
  hooks('floor')
    .map(floor => floor(board))
    .join('');

// Wall colours for each kind of level: [front, edge, side].
const FRAME = {
  '': ['#60b3cf', '#135672', '#4393b7'],
  Hard: ['#9d60cf', '#4b1372', '#8742b7'],
  'Super Hard': ['#d1608b', '#731336', '#b9436c'],
};
export function backdrop(game, kind = '') {
  const b = game.b,
    cells = [],
    [wall, edge, side] = FRAME[kind] ?? FRAME[''],
    // Sandcastles are walls to the rules, but they stand on the floor.
    castles = new Set((b.castles ?? []).map(q => q + '')),
    inside = new Set(b.walls.map(q => q + '').filter(q => !castles.has(q)));
  for (let r = 0; r < b.h; r++) for (let c = 0; c < b.w; c++) if (!inside.has(r + ',' + c)) cells.push([r, c]);
  const ring = outline(cells, 28, 28),
    at = (d, y, rest) => `<path d="${d}" transform="translate(0 ${y})" ${rest}/>`,
    line = `stroke="${edge}" stroke-width="6" stroke-linejoin="round"`;
  return (
    `<g fill="${edge}" fill-opacity=".085">${Array.from({length: 15}, (_, i) => 88 - i * 3)
      .map(y => at(ring, y, ''))
      .join('')}</g>` +
    at(ring, 9, `fill="${edge}" ${line}`) +
    at(ring, -9, `fill="${edge}" ${line}`) +
    at(ring, 8, `fill="${side}"`) +
    at(ring, 3, `fill="${wall}"`) +
    at(ring, -8, `fill="${wall}"`) +
    at(outline(cells, 3, 1, 16), -5, `fill="${side}"`) +
    at(outline(cells, 3, 1, 16), 0, `fill="${edge}"`) +
    at(outline(cells, 0, 1, 18), 0, 'fill="#fbe9df"') +
    cells
      .map(([r, c]) => `<rect x="${c * CELL + 3}" y="${r * CELL + 3}" width="94" height="94" rx="9" fill="#f3cfb7"/>`)
      .join('') +
    ground(b)
  );
}

// The part of the plane a board needs, as an SVG viewBox.
export function view(b) {
  const m = {left: 40, right: 40, top: 44, bottom: 118};
  for (const margins of hooks('margins')) margins(b, m);
  return [-m.left, -m.top, b.w * CELL + m.left + m.right, b.h * CELL + m.top + m.bottom];
}

// A board as one picture, for tools that do not play on it.
export function svg(board, {kind = '', id = 'x', label = 'A board', arrow = ''} = {}) {
  const g = new Game(board),
    v = view(board);
  return `<svg class="board" viewBox="${v.join(' ')}" role="img" aria-label="${label}">${backdrop(g, kind)}${items(
    g,
    id,
  )
    .map(([, s, x, y]) => `<g transform="translate(${x} ${y})">${s}</g>`)
    .join('')}${arrow}</svg>`;
}
