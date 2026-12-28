// Sand with a castle on it, which never moves (level 700). For the rules it is wall: board.castles only lists which of
// the walls are drawn this way.
import {CELL} from '../constants.js';
import sand from './sand.js';

const CASTLE =
  '<g stroke="#8a6f4e" stroke-width="3" stroke-linejoin="round" fill="#b9a383">' +
  '<path d="M-30 24V-2h9v7h8v-7h9v26ZM4 24V-2h9v7h8v-7h9v26Z"/><path d="M-14 24V-18h7v8h5v-8h4v8h5v-8h7v42Z"/>' +
  '<path d="M-6 24V13a6 7 0 0 1 12 0v11Z" fill="#7a6244"/><path d="M0-18V-36" fill="none"/><path d="M1-36l15 5-15 6Z" fill="#e8413c"/></g>';

// The cells that hang together.
function blocks(cells) {
  const left = [...cells],
    out = [];
  while (left.length) {
    const block = [left.shift()];
    for (const [r, c] of block)
      for (let i = left.length - 1; i >= 0; i--)
        if (Math.abs(left[i][0] - r) + Math.abs(left[i][1] - c) === 1) block.push(...left.splice(i, 1));
    out.push(block);
  }
  return out;
}

export default {
  name: 'sandcastle',
  on: board => !!board.castles?.length,
  floor: board =>
    blocks(board.castles ?? [])
      .map((cells, i) => {
        // In the middle of the block, or on the cell nearest to it if the middle lies outside.
        const mean = [0, 1].map(k => cells.reduce((n, q) => n + q[k], 0) / cells.length),
          far = ([r, c]) => Math.hypot(r - mean[0], c - mean[1]),
          [r, c] = cells.some(q => far(q) < 0.75) ? mean : cells.reduce((a, q) => (far(q) < far(a) ? q : a));
        return sand.ground({sand: true, cells}, 'castle' + i + cells[0].join('-')) + `<g transform="translate(${c * CELL + 50} ${r * CELL + 50})">${CASTLE}</g>`;
      })
      .join(''),
};
