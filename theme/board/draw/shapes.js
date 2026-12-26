// Drawing helpers that work on the cells of a hole. All return SVG text; positions are in SVG units inside the hole.
import {CELL} from '../constants.js';

// Path around a set of cells, moved outwards by `out` (inwards if negative).
// `radius` rounds the outer corners, `hollow` the ones that point inwards.
export function outline(cells, out, radius, hollow = radius) {
  const has = new Set(cells.map(q => q[0] + ',' + q[1])),
    next = new Map();
  const add = (a, b) => {
    const k = a + '';
    next.has(k) ? next.get(k).push(b) : next.set(k, [b]);
  };
  for (const [r, c] of cells) {
    if (!has.has(r - 1 + ',' + c)) add([c, r], [c + 1, r]);
    if (!has.has(r + ',' + (c + 1))) add([c + 1, r], [c + 1, r + 1]);
    if (!has.has(r + 1 + ',' + c)) add([c + 1, r + 1], [c, r + 1]);
    if (!has.has(r + ',' + (c - 1))) add([c, r + 1], [c, r]);
  }
  let d = '';
  while (next.size) {
    const start = [...next.keys()][0].split(',').map(Number),
      loop = [start];
    let at = start,
      dir = null;
    do {
      const k = at + '',
        outs = next.get(k);
      // Where two cells touch by a corner, turn right to stay on the same cell.
      let n = 0;
      if (outs.length > 1 && dir)
        n = Math.max(
          0,
          outs.findIndex(o => o[0] - at[0] === -dir[1] && o[1] - at[1] === dir[0]),
        );
      const to = outs.splice(n, 1)[0];
      if (!outs.length) next.delete(k);
      dir = [to[0] - at[0], to[1] - at[1]];
      at = to;
      loop.push(at);
    } while (at + '' !== start + '');
    loop.pop();
    const n = loop.length,
      corners = [];
    for (let i = 0; i < n; i++) {
      const p = loop[(i + n - 1) % n],
        q = loop[i],
        s = loop[(i + 1) % n],
        a = [q[0] - p[0], q[1] - p[1]],
        b = [s[0] - q[0], s[1] - q[1]];
      if (a[0] === b[0] && a[1] === b[1]) continue;
      corners.push({x: q[0] * CELL + (a[1] + b[1]) * out, y: q[1] * CELL - (a[0] + b[0]) * out, a, b});
    }
    corners.forEach((q, i) => {
      const f = v => +v.toFixed(1),
        R = q.a[0] * q.b[1] > q.a[1] * q.b[0] ? radius : hollow;
      d += `${i ? 'L' : 'M'}${f(q.x - q.a[0] * R)} ${f(q.y - q.a[1] * R)}Q${f(q.x)} ${f(q.y)} ${f(q.x + q.b[0] * R)} ${f(q.y + q.b[1] * R)}`;
    });
    d += 'Z';
  }
  return d;
}

// One filled ring of a hole's rim, `inset` units inside its edge.
export const ring = (cells, inset, fill) =>
  `<path d="${outline(cells, -inset, Math.max(1.5, 13 - inset), 3 + inset * 0.8)}" fill="${fill}"/>`;

export const perCell = (cells, svg) =>
  cells.map(([r, c]) => `<g transform="translate(${c * CELL} ${r * CELL})">${svg}</g>`).join('');

export const number = (x, y, n, size = 44, edge = '#2e6001') =>
  `<text x="${x}" y="${y}" font-size="${size}" class="num" stroke="${edge}">${n}</text>`;

// Where the game puts things on a hole:
//   row, column       its longest straight line of cells each way, as {at, from, to}
//   onRow, onColumn   [x, y] of the middle of those lines
//   full, square      is the hole a rectangle, or even a square?
//   centre            [x, y] for a lock, a star or the number on ice: the middle of a rectangle, else of the longer line
//   middle            [x, y] of the middle of the box around the hole
export function layoutOf(cells) {
  const middleOf = v => {
    const s = cells.map(q => q[v]);
    return ((Math.min(...s) + Math.max(...s) + 1) * CELL) / 2;
  };
  const longest = v => {
    const lines = [];
    for (const at of new Set(cells.map(q => q[v]))) {
      for (const p of cells
        .filter(q => q[v] === at)
        .map(q => q[1 - v])
        .sort((a, b) => a - b)) {
        const last = lines.at(-1);
        if (last?.at === at && last.to === p) last.to++;
        else lines.push({at, from: p, to: p + 1});
      }
    }
    return lines.sort((a, b) => b.to - b.from - (a.to - a.from))[0];
  };
  const row = longest(0),
    column = longest(1),
    middle = [middleOf(1), middleOf(0)];
  const onRow = [((row.from + row.to) * CELL) / 2, row.at * CELL + 50];
  const onColumn = [column.at * CELL + 50, ((column.from + column.to) * CELL) / 2];
  const full = cells.length * CELL * CELL === middle[0] * middle[1] * 4;
  const centre = full ? middle : row.to - row.from >= column.to - column.from ? onRow : onColumn;
  return {row, column, onRow, onColumn, full, square: middle[0] === middle[1], centre, middle};
}

// The striped floor under a rope or a barricade.
export const stripes = (id, cells) =>
  `<defs><pattern id="${id}" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><path d="M0 0H34V34H0Z" fill="#f7cd6e"/><path d="M0 0H15V34H0Z" fill="#a3896e"/></pattern></defs>` +
  cells
    .map(([r, c]) => `<rect x="${c * CELL + 4}" y="${r * CELL + 4}" width="92" height="92" rx="9" fill="url(#${id})"/>`)
    .join('');
