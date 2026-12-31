// A chained hole. It cannot be moved until enough cats with a key of its colour have been taken.
// hole.lock: {key: colour, n: keys still missing}. cat.key: the colour of the key it holds.
import {CELL, inkOf} from '../constants.js';
import {number} from '../draw/shapes.js';
import {picture} from '../draw/sprites.js';

function chains(h, {row, column, onRow, onColumn, centre, full, square}) {
  const [fill, line] = inkOf(h.lock.key),
    metal = h.lock.key === 'w' ? '#dfeaf0' : fill;
  const wide = row.to - row.from > column.to - column.from;
  // Chains run along both arms where these cross in the middle, else along the longer one.
  const both = full ? square : onRow + '' === onColumn + '';
  const [x, y] = full ? centre : wide ? onRow : onColumn;
  const flat = [-13, 13].map(o => `M${row.from * CELL + 5} ${y + o}H${row.to * CELL - 5}`).join('');
  const upright = [-13, 13].map(o => `M${x + o} ${column.from * CELL + 5}V${column.to * CELL - 5}`).join('');
  const bars = (wide || both ? flat : '') + (!wide || both ? upright : '');
  const shackle = 'M-15-8V-22A15 15 0 0 1 15-22V-8';
  return `<path d="${bars}" stroke="${line}" stroke-width="11"/><path d="${bars}" stroke="${metal}" stroke-width="6"/><g transform="translate(${x} ${y})"><path d="${shackle}" fill="none" stroke="${line}" stroke-width="13"/><path d="${shackle}" fill="none" stroke="${metal}" stroke-width="7"/><rect x="-25" y="-10" width="50" height="42" rx="9" fill="${metal}" stroke="${line}" stroke-width="4"/>${number(0, 25, h.lock.n, 40)}</g>`;
}

export default {
  name: 'key-and-lock',
  applies: h => !!h.lock,
  holds: h => h.lock?.n > 0,
  catTaken(game, cat) {
    // One key opens one padlock: the first hole in the level's own order that still has one of that colour (level 1697 has two).
    const h = cat.key && game.b.holes.find(h => h.lock?.key === cat.key && h.lock.n > 0);
    if (h) h.lock.n--;
  },
  over: (h, layout) => (h.lock?.n > 0 ? chains(h, layout) : ''),
  held: q => (q.key && q.key !== 'hand' ? picture('key-' + q.key) : ''),
  words: {
    hole: {
      lock(h, [key, n]) {
        h.lock = {key, n: +n};
      },
    },
    cat: {
      key(q, [k]) {
        q.key = k;
      },
    },
  },
};
