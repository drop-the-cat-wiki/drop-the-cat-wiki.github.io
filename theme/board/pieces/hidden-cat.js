// A cat whose colour is hidden under a grey "?" (level 800). For the rules it is a cat of its true colour, which is
// its letter in the map; the board only draws it grey. Its card: "If a hole of the same color is placed near it, the
// hidden cat appears and drops into the hole." The board does not reveal it yet: how near "near" is has not been measured.
import {UNKNOWN} from '../draw/sprites.js';

export default {
  name: 'hidden-cat',
  on: board => board.cats.some(q => q.veiled),
  face: q => (q.veiled ? UNKNOWN : ''),
  words: {
    cat: {
      veiled(q) {
        q.veiled = true;
      },
    },
  },
};
