// Reads boards written as a small map in the front matter of an entry. CONTRIBUTING.md explains the notation to authors.
import {PIECES} from './pieces/index.js';

const TILES = new Map(PIECES.filter(p => p.tile).map(p => [p.tile.char, p.tile.make]));
const wordsFor = what => Object.assign({}, ...PIECES.map(p => p.words?.[what]));
const LINES = wordsFor('line');
const ON_HOLE = {
  ...wordsFor('hole'),
  need(h, [n]) {
    h.need = +n;
  },
};
const ON_CAT = wordsFor('cat');

const place = text => text.split(',').map(Number);
// Cats waiting in a box: "r" red, "r*" starry red, "g+y" green with a yellow key.
const queue = words =>
  words.map(w => ({k: w[0] + (w.includes('*') ? '*' : ''), ...(w.includes('+') ? {key: w[w.indexOf('+') + 1]} : {})}));

export function parseMap({map, set = []}) {
  const lines = map.replace(/^\n+|\n+$/g, '').split('\n'),
    w = Math.max(...lines.map(l => l.length)),
    rows = lines.map(l => l.padEnd(w, '#'));
  const board = {w, h: rows.length, walls: [], cats: [], holes: [], boxes: [], ties: []},
    seen = new Set();
  rows.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      if (ch === '#') board.walls.push([r, c]);
      else if (/[a-z]/.test(ch)) board.cats.push({r, c, k: ch});
      else if ((/[A-Z]/.test(ch) || TILES.has(ch)) && !seen.has(r + ',' + c)) {
        const shape = connected(rows, r, c, seen),
          r0 = Math.min(...shape.map(q => q[0])),
          c0 = Math.min(...shape.map(q => q[1]));
        const cells = shape.map(([y, x]) => [y - r0, x - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        board.holes.push({r: r0, c: c0, cells, k: TILES.has(ch) ? 'w' : ch.toLowerCase(), ...TILES.get(ch)?.()});
      }
    }),
  );

  const holeOn = text => {
    const [r, c] = place(text),
      i = board.holes.findIndex(h => h.cells.some(q => q[0] + h.r === r && q[1] + h.c === c));
    if (i < 0) throw Error('no hole there');
    return i;
  };
  const catOn = text => board.cats.find(q => q.r + ',' + q.c === text) ?? fail('no cat there');
  for (const line of set) {
    const [what, where, ...rest] = line.trim().split(/\s+/);
    try {
      if (what === 'hole')
        (ON_HOLE[rest[0]] ?? fail(`unknown word '${rest[0]}'`))(board.holes[holeOn(where)], rest.slice(1));
      else if (what === 'cat') (ON_CAT[rest[0]] ?? fail(`unknown word '${rest[0]}'`))(catOn(where), rest.slice(1));
      else (LINES[what] ?? fail(`unknown word '${what}'`))(board, where, rest, {holeOn, place, queue});
    } catch (e) {
      throw Error(`cannot read the line '${line}': ${e.message}`);
    }
  }
  return board;
}

function fail(message) {
  throw Error(message);
}

// All cells with the same letter that hang together with this one.
function connected(rows, r, c, seen) {
  const shape = [],
    todo = [[r, c]];
  while (todo.length) {
    const [y, x] = todo.pop();
    if (seen.has(y + ',' + x) || rows[y]?.[x] !== rows[r][c]) continue;
    seen.add(y + ',' + x);
    shape.push([y, x]);
    todo.push([y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]);
  }
  return shape;
}
