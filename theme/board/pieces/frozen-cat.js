// A cat in a block of ice. No hole can take it, and it is in the way of every hole, until enough other cats have fallen.
// cat.ice: how many cats still have to fall. Cats out of boxes and towers count too.
import {number} from '../draw/shapes.js';

export default {
  name: 'frozen-cat',
  on: board => board.cats.some(q => q.ice > 0),
  keeps: q => q.ice > 0,
  catTaken(game) {
    for (const q of [...game.b.cats, ...game.b.holes.flatMap(h => h.under?.cats ?? [])]) if (!q.gone && q.ice > 0) q.ice--;
  },
  // The block sticks out of the cell by a fifth on each side.
  onCat: q =>
    q.ice > 0
      ? '<image href="img/cats/ice.webp" x="-20" y="-20" width="140" height="140"/>' + number(50, 68, q.ice, 52)
      : '',
  words: {
    cat: {
      ice(q, [n]) {
        q.ice = +n;
      },
    },
  },
};
