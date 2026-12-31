// A grey hole that does not show its colour until enough holes have been filled. It can be moved, but takes no cat until then.
// hole.hidden: how many holes or layers still have to be filled.
import {number, outline, perCell, ring} from '../draw/shapes.js';

const MARK =
  '<g fill="#e5e5e3"><path d="M22 20 34 16 42 22 54 13 62 46 26 52Z"/><circle cx="72" cy="88" r="4"/></g><path d="M62 64Q66 54 76 58T76 72L73 79" fill="none" stroke="#e5e5e3" stroke-width="7" stroke-linecap="round"/>';

export default {
  name: 'hidden-hole',
  applies: h => h.hidden > 0,
  shut: h => h.hidden > 0,
  holeFilled(game) {
    for (const h of game.allHoles) if (h.hidden > 0) h.hidden--;
  },
  cover(h, id, {centre: [x, y]}) {
    if (!(h.hidden > 0)) return '';
    return (
      `<clipPath id="c${id}"><path d="${outline(h.cells, -14, 2, 12)}"/></clipPath>` +
      ring(h.cells, 0, '#656564') +
      ring(h.cells, 4, '#d0d0ce') +
      ring(h.cells, 9, '#b1b1af') +
      ring(h.cells, 13, '#676666') +
      `<g clip-path="url(#c${id})">${perCell(h.cells, MARK)}</g>` +
      number(x, y + 17, h.hidden, 48)
    );
  },
  words: {
    hole: {
      hidden(h, [n]) {
        h.hidden = +n;
      },
    },
  },
};
