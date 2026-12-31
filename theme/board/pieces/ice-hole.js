// A frozen hole. It cannot be moved, and melts by one each time any hole is full. In a layered hole every layer counts.
// hole.ice: how many holes or layers still have to be filled.
import {outline, ring, number, perCell} from '../draw/shapes.js';

const SHARDS =
  '<path d="M0 22 46 0 74 40 30 62Z" fill="#fff" opacity=".28"/><path d="M74 40 100 14V74L52 100Z" fill="#00d3ef" opacity=".55"/><path d="M0 70 30 62 52 100H8Z" fill="#fff" opacity=".4"/><path d="M0 22 46 0 74 40 30 62ZM74 40 100 14M30 62 52 100 74 40M0 70 30 62" fill="none" stroke="#fff" stroke-width="1.200" opacity=".6"/>';

export default {
  name: 'ice-hole',
  applies: h => h.ice > 0,
  holds: h => h.ice > 0,
  holeFilled(game) {
    for (const h of game.allHoles) if (h.ice > 0) h.ice--;
  },
  cover(h, id, {centre: [x, y]}) {
    if (!(h.ice > 0)) return '';
    return (
      `<clipPath id="c${id}"><path d="${outline(h.cells, -8, 5, 12)}"/></clipPath>` +
      ring(h.cells, 0, '#007697') +
      ring(h.cells, 3.8, '#00d7fd') +
      ring(h.cells, 8, '#6fe7e6') +
      `<g clip-path="url(#c${id})">${perCell(h.cells, SHARDS)}</g>` +
      number(x, y + 18, h.ice, 52)
    );
  },
  words: {
    hole: {
      ice(h, [n]) {
        h.ice = +n;
      },
    },
  },
};
