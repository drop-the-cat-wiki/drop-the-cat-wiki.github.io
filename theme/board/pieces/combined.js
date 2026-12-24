// Holes sewn together: they move as one until one of them closes.
// board.ties: [[hole, hole], ...]
import {CELL, SIDES} from '../constants.js';

const STITCH =
  '<path d="M-9-34 9-22M9-34-9-22M-9 22 9 34M9 22-9 34" stroke="#5a2f16" stroke-width="6" stroke-linecap="round"/><path d="M0 0-18-12V12Z" fill="#46d9ff" stroke="#16708f" stroke-width="3" stroke-linejoin="round"/><path d="M0 0 18-12V12Z" fill="#ff7ad0" stroke="#8c1859" stroke-width="3" stroke-linejoin="round"/><circle r="6" fill="#d8f25a" stroke="#5c7a00" stroke-width="3"/>';

export default {
  name: 'combined',
  on: board => board.ties?.length > 0,
  partners: (board, i) => board.ties.filter(t => t.includes(i)).map(([a, b]) => (a === i ? b : a)),
  holeClosed(game, j) {
    game.b.ties = game.b.ties.filter(t => !t.includes(j));
  },
  // A bow on every edge the two holes share.
  extras: board =>
    board.ties.map(([p, q]) => {
      const a = board.holes[p],
        z = board.holes[q];
      let svg = '';
      for (const [r, c] of a.cells)
        for (const [y, x] of Object.values(SIDES)) {
          if (z.cells.some(o => o[0] + z.r === r + a.r + y && o[1] + z.c === c + a.c + x))
            svg += `<g transform="translate(${(c + 0.5 + x / 2) * CELL} ${(r + 0.5 + y / 2) * CELL}) rotate(${y ? 90 : 0})">${STITCH}</g>`;
        }
      return [`t${p}_${q}`, svg, a.c * CELL, a.r * CELL];
    }),
  words: {
    line: {
      tie(board, where, [other], {holeOn}) {
        board.ties.push([holeOn(where), holeOn(other)]);
      },
    },
  },
};
