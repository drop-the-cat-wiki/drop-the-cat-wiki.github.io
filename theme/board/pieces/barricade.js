// A fish bone across striped squares, from a grey block with a paw. All of it is closed. Each cat that falls, of any colour,
// opens the square at the head's end.
// board.barricades: [{block: [r, c], cells: [[r, c], ...]}, ...], the cells from the block outwards.
import {CELL} from '../constants.js';
import {stripes} from '../draw/shapes.js';

const middle = ([r, c]) => [c * CELL + 50, r * CELL + 50];
const BONE = '#fffdf3',
  LINE = '#6b4c33';

function draw({block, cells}, id) {
  const [x, y] = middle(block),
    paw = [
      [50, 60, 21, 17],
      [24, 40, 9, 11],
      [42, 26, 9, 11],
      [60, 26, 9, 11],
      [77, 40, 9, 11],
    ].map(([cx, cy, rx, ry]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`);
  const tile = `<g transform="translate(${x - 50} ${y - 50})"><rect x="2" y="2" width="96" height="96" rx="7" fill="#dad9d6" stroke="#8d8d8b" stroke-width="4"/><path d="M6 84H94V90Q94 94 90 94H10Q6 94 6 90Z" fill="#b9b9b8"/><g fill="#ff8080" stroke="#ff1717" stroke-width="3">${paw.join('')}</g></g>`;
  if (!cells.length) return tile;
  // Along each square: the backbone with its ribs. At a bend it turns in the middle of the square.
  const way = [block, ...cells].map(middle),
    [hx, hy] = way.at(-1),
    [px, py] = way.at(-2),
    [dx, dy] = [Math.sign(hx - px), Math.sign(hy - py)],
    d = 'M' + way.map(p => p.join(' ')).join('L') + `L${hx + dx * 20} ${hy + dy * 20}`,
    ribs = way.slice(1).flatMap(([x1, y1], i) => {
      const [x0, y0] = way[i],
        [ux, uy] = [Math.sign(x1 - x0), Math.sign(y1 - y0)];
      return [-38, -12, 14].map(
        at => `M${x1 + ux * at - uy * 15} ${y1 + uy * at - ux * 15}L${x1 + ux * at + uy * 15} ${y1 + uy * at + ux * 15}`,
      );
    }),
    turn = (Math.atan2(dy, dx) * 180) / Math.PI,
    bone = `<path d="${d}${ribs.join('')}" fill="none" stroke-linecap="round"`;
  return (
    stripes('w' + id, cells) +
    `${bone} stroke="${LINE}" stroke-width="16"/>${bone} stroke="${BONE}" stroke-width="10"/>` +
    `<g transform="translate(${hx} ${hy}) rotate(${turn})"><path d="M14-20L42 0 14 20Q22 0 14-20Z" fill="${BONE}" stroke="${LINE}" stroke-width="4" stroke-linejoin="round"/><circle cx="27" cy="-3" r="3" fill="${LINE}"/></g>` +
    tile
  );
}

export default {
  name: 'barricade',
  on: board => !!board.barricades?.length,
  bars: (board, h, r, c) =>
    !!board.barricades?.some(({block, cells}) => [block, ...cells].some(([y, x]) => y === r && x === c)),
  catTaken(game) {
    for (const bar of game.b.barricades ?? []) bar.cells.pop();
  },
  extras: board => (board.barricades ?? []).map((bar, i) => ['w' + i, draw(bar, i), 0, 0]),
  words: {
    line: {
      barricade(board, block, cells, {place}) {
        (board.barricades ??= []).push({block: place(block), cells: cells.map(place)});
      },
    },
  },
};
