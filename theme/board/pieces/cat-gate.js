// Fences on some edges of a hole. No cat gets in over a fence.
// hole.gates: [[y, x, side], ...] with the cell inside the hole and 'up', 'down', 'left' or 'right'.
import {CELL, SIDES} from '../constants.js';

// Fences above and below a cell are seen from the front, those beside it end on.
function fence([r, c, side]) {
  const x = c * CELL,
    y = r * CELL;
  const bar = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.500"/>`;
  let wood;
  if (side === 'up' || side === 'down') {
    const top = side === 'up' ? y - 21 : y + 69;
    wood =
      bar(x + 3, top + 8, 94, 6) +
      bar(x + 3, top + 19, 94, 6) +
      [3, 24.5, 46, 67.5, 86].map(o => bar(x + o, top, 11, 30)).join('');
  } else {
    const left = side === 'left' ? x + 1 : x + 88;
    wood = [2, 35, 68].map(o => bar(left, y + o, 11, 31)).join('');
  }
  return `<g fill="#fd8121" stroke="#811b06" stroke-width="3">${wood}</g>`;
}

export default {
  name: 'cat-gate',
  applies: h => h.gates?.length > 0,
  refuses: (h, y, x, side) => !!h.gates?.some(g => g[0] === y && g[1] === x && g[2] === side),
  over: h => (h.gates ?? []).map(fence).join(''),
  words: {
    hole: {
      // Every outer edge on that side of the hole.
      gate(h, [side]) {
        const [dr, dc] = SIDES[side],
          inside = ([y, x]) => h.cells.some(q => q[0] === y + dr && q[1] === x + dc);
        h.gates = [...(h.gates ?? []), ...h.cells.filter(q => !inside(q)).map(([y, x]) => [y, x, side])];
      },
    },
  },
};
