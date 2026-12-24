// Starry holes take only starry cats of their colour. The star is part of the colour: "r*" and "r" never match.
import {CELL} from '../constants.js';
import {star, stars} from '../draw/sprites.js';

export default {
  name: 'star',
  applies: h => h.k.includes('*'),
  inside(h, {centre, onRow, onColumn, full}) {
    if (!h.k[1]) return '';
    // A bent hole has a second group of stars, on its other arm. Where the arms cross there is room for one only.
    const other = onRow === centre ? onColumn : onRow,
      apart = Math.hypot(other[0] - centre[0], other[1] - centre[1]) >= CELL;
    return stars(...centre) + (!full && h.cells.length > 3 && apart ? stars(...other) : '');
  },
  onCat: q => (q.k[1] ? star(73.5, 13, 1) : ''),
  words: {
    hole: {
      star(h) {
        h.k += '*';
      },
    },
    cat: {
      star(q) {
        q.k += '*';
      },
    },
  },
};
