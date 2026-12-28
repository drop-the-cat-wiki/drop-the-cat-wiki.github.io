// A hole with a golden rim (level 900 on). When its last cat has fallen it does not leave: it stays where it is as a
// golden plate, and is a wall from then on. hole.lockdown marks such a hole.
import {CELL} from '../constants.js';
import {outline, ring} from '../draw/shapes.js';

const GOLD = ['#ffd34d', '#8a5a00'];

const block = (game, h) => h.cells.forEach(([y, x]) => game.wall.add(h.r + y + ',' + (h.c + x)));

export default {
  name: 'lockdown-hole',
  applies: h => !!h.lockdown,
  prepare(game) {
    // A copy of a game has lost its set of walls.
    for (const h of game.b.holes) if (h.lockdown && h.gone) block(game, h);
  },
  holeClosed(game, j) {
    const h = game.b.holes[j];
    if (h.lockdown) block(game, h);
  },
  rim: h => (h.lockdown ? GOLD : ''),
  extras: board =>
    board.holes.flatMap((h, i) =>
      h.gone && h.lockdown
        ? [['p' + i, ring(h.cells, 0, GOLD[1]) + ring(h.cells, 3.9, GOLD[0]) + `<path d="${outline(h.cells, -13, 4, 12)}" fill="#ffe48a"/>`, h.c * CELL, h.r * CELL]]
        : [],
    ),
  words: {
    hole: {
      lockdown(h) {
        h.lockdown = true;
      },
    },
  },
};
