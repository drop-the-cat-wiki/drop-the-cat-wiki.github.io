import {CELL, inkOf} from '../constants.js';
import {hooks} from '../pieces/index.js';
import {layoutOf, number, outline, ring} from './shapes.js';

const first = (name, ...args) => {
  for (const hook of hooks(name)) {
    const svg = hook(...args);
    if (svg) return svg;
  }
  return '';
};
const all = (name, ...args) =>
  hooks(name)
    .map(hook => hook(...args))
    .join('');

// A hole seen from above. Its walls are lit at the top; the dark ground is the same shape, moved down and blurred.
function openGround(h, id, layout) {
  const [fur, line, top, deep] = inkOf(h.k),
    rim = first('rim', h),
    edge = rim ? 6.4 : 0,
    wall = rim ? 17 : 11.7,
    [x, y] = layout.middle;
  return (
    `<defs><clipPath id="c${id}"><path d="${outline(h.cells, -wall, 1.5, 12)}"/></clipPath><filter id="f${id}" filterUnits="userSpaceOnUse" x="-60" y="-60" width="${x * 2 + 160}" height="${y * 2 + 160}"><feGaussianBlur stdDeviation="9 18"/></filter></defs>` +
    (rim ? ring(h.cells, 0, rim[1]) + ring(h.cells, 3.9, rim[0]) : '') +
    ring(h.cells, edge, line) +
    ring(h.cells, rim ? 8.8 : 3.8, fur) +
    ring(h.cells, wall, top) +
    `<g clip-path="url(#c${id})"><path d="${outline(h.cells, 1 - wall, 6)}" transform="translate(0 46)" fill="${deep}" filter="url(#f${id})"/></g>`
  );
}

// The number of cats still missing. It stands on the cell furthest down and right, or up and right if a fence is in the way.
function badge(h) {
  const corner = way => [...h.cells].sort((a, b) => way * (b[0] - a[0]) + b[1] - a[1] || b[1] - a[1])[0];
  const low = corner(1),
    fenced = h.gates?.some(([y, x, side]) => y === low[0] && x === low[1] && (side === 'down' || side === 'right'));
  const [r, c] = fenced ? corner(-1) : low,
    [fur, line] = inkOf(h.k);
  const x = (c + 1) * CELL - 47.7,
    y = fenced ? r * CELL + 0.3 : (r + 1) * CELL - 47.7;
  return `<rect x="${x + 1.7}" y="${y + 1.7}" width="44" height="44" rx="12" fill="${fur}" stroke="${line}" stroke-width="3.400"/>${number(x + 22.5, y + 37.5, h.need)}`;
}

// `id` must be unique on the page, because SVG clips and filters are found by id.
export function drawHole(h, id = 'x') {
  const layout = layoutOf(h.cells),
    cover = first('cover', h, id, layout);
  if (cover) return cover;
  const ground =
    first('ground', h, id) ||
    openGround(h, id, layout) + all('inside', h, layout) + (h.need > 0 || h.gone ? badge(h) : '');
  return ground + all('over', h, layout);
}
