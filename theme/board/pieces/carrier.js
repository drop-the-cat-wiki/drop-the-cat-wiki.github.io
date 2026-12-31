// A cat in a bowl beside its hole (level 850 on). hole.bowl: {k, dr, dc, key?, cut?}: the cat's colour, where its bowl stands
// from the hole's r, c (dr, dc), and a key or scissors it holds. The bowl has the colour of its hole and moves with it. The rules of
// falling are in game.js. When the hole is full first, the bowl goes and the cat stays on the floor where the bowl was
// before that move.
import {CELL, inkOf} from '../constants.js';

// The bowl from its own cell: the cat sits in it, and the front of the bowl covers its lower part. cat(q) draws the cat.
const bowlSvg = (h, cat) => {
  const [fill, line] = inkOf(h.k),
    {dr, dc, ...held} = h.bowl;
  return (
    cat(held) +
    `<path d="M12 60H88Q84 94 50 95Q16 94 12 60Z" fill="${fill}" stroke="${line}" stroke-width="5" stroke-linejoin="round"/>`
  );
};

export default {
  name: 'carrier-hole',
  on: board => board.holes.some(h => h.bowl),
  extras: (board, {cat}) =>
    board.holes.flatMap((h, i) =>
      h.gone || !h.bowl ? [] : [['o' + i, bowlSvg(h, cat), (h.c + h.bowl.dc) * CELL, (h.r + h.bowl.dr) * CELL]],
    ),
  holeClosed(game, j) {
    const h = game.b.holes[j];
    if (!h.bowl) return;
    const {dr, dc, ...cat} = h.bowl,
      // A full lockdown hole stays on the board, and so does the cat beside it.
      [r, c] = (!h.lockdown && h.bowlBefore) || [h.r + dr, h.c + dc];
    game.b.cats.push({...cat, r, c});
    h.bowl = null;
  },
  words: {
    hole: {
      bowl(h, [k, dr, dc]) {
        h.bowl = {k, dr: +dr, dc: +dc};
      },
    },
  },
};
