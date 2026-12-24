// Striped floor with a rope across it. It cannot be moved, and is gone once enough cats with scissors
// of its colour have been taken.
// hole.rope: {key: colour, n: strands left}. cat.cut: the colour of the scissors it holds.
import {CELL, SIDES, inkOf} from '../constants.js';

function draw(h, id) {
  const [fill, line] = inkOf(h.rope.key);
  // The strands follow the cells from one end of the shape to the other.
  const left = new Map(h.cells.map(q => [q + '', q]));
  const beside = q =>
    Object.values(SIDES)
      .map(d => left.get([q[0] + d[0], q[1] + d[1]] + ''))
      .filter(Boolean);
  const way = [h.cells.find(q => beside(q).length < 2) ?? h.cells[0]];
  for (let q = way[0]; q;) {
    left.delete(q + '');
    q = beside(q)[0];
    if (q) way.push(q);
  }
  const strand = at => {
    // Strands lie side by side: each point moves across the rope, and at a bend across both arms.
    const across = (p, q) => (p && q ? [p[0] - q[0], q[1] - p[1]] : [0, 0]);
    const points = way.map((q, i) => {
        const before = across(way[i - 1], q),
          after = across(q, way[i + 1]),
          shift = v => (before[v] === after[v] ? before[v] : before[v] + after[v]) * at;
        return [q[1] * CELL + 50 + shift(0), q[0] * CELL + 50 + shift(1)];
      }),
      d = 'M' + points.map(p => p.join(' ')).join('L');
    const knot = ([x, y]) =>
      `<path d="M${x - 5} ${y}h10v24h-10Z" fill="${fill}" stroke="${line}" stroke-width="4"/><circle cx="${x}" cy="${y}" r="14" fill="${fill}" stroke="${line}" stroke-width="4"/>`;
    return `<g fill="none" stroke-linejoin="round"><path d="${d}" stroke="${line}" stroke-width="14"/><path d="${d}" stroke="${fill}" stroke-width="7"/></g>${knot(points[0])}${knot(points.at(-1))}`;
  };
  const stripes = `<pattern id="r${id}" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><path d="M0 0H34V34H0Z" fill="#f7cd6e"/><path d="M0 0H15V34H0Z" fill="#a3896e"/></pattern>`;
  const floor = h.cells
    .map(
      ([r, c]) => `<rect x="${c * CELL + 4}" y="${r * CELL + 4}" width="92" height="92" rx="9" fill="url(#r${id})"/>`,
    )
    .join('');
  return `<defs>${stripes}</defs>${floor}${Array.from({length: h.rope.n}, (_, i) => strand((i - (h.rope.n - 1) / 2) * 33)).join('')}`;
}

function scissors(k) {
  const [fill, line] = inkOf(k),
    ring = k === 'w' ? '#c6dce3' : fill;
  return `<g transform="translate(20 34)" stroke="${line}" stroke-width="4" stroke-linejoin="round"><path d="M-22-24Q-14-32-9-24L8 6-2 12ZM14-34Q24-34 21-24L8 10-3 4Z" fill="#959595"/><g fill="none"><circle cx="-8" cy="25" r="10" stroke-width="13"/><circle cx="23" cy="19" r="10" stroke-width="13"/><g stroke="${ring}" stroke-width="6"><circle cx="-8" cy="25" r="10"/><circle cx="23" cy="19" r="10"/></g></g></g>`;
}

export default {
  name: 'rope',
  applies: h => !!h.rope,
  prepare(game) {
    for (const h of game.b.holes) if (h.rope) h.sand = true;
  },
  holds: h => h.rope?.n > 0,
  catTaken(game, cat) {
    if (cat.cut)
      for (const h of game.b.holes) if (h.rope?.key === cat.cut && h.rope.n > 0 && !--h.rope.n) h.gone = true;
  },
  cover: (h, id) => (h.rope ? draw(h, id) : ''),
  held: q => (q.cut ? scissors(q.cut) : ''),
  tile: {char: '=', make: () => ({sand: true, rope: {key: 'w', n: 1}})},
  words: {
    hole: {
      rope(h, [key, n]) {
        h.rope = {key, n: +n};
      },
    },
    cat: {
      scissors(q, [k]) {
        q.cut = k;
      },
    },
  },
};
