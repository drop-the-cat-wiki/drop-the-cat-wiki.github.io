// Starry holes take only starry cats of their colour. The star is part of the colour: "r*" and "r" never match.
import {star, stars} from '../draw/sprites.js';

export default {
  name: 'star',
  applies: h => h.k.includes('*'),
  inside(h, {centre, onRow, onColumn, full}) {
    if (!h.k[1]) return '';
    // A bent hole has a second group of stars, on its other arm.
    const other = onRow === centre ? onColumn : onRow;
    return stars(...centre) + (!full && h.cells.length > 3 ? stars(...other) : '');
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
