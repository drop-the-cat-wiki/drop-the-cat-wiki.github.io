// Coloured squares of the floor. Only holes of the same colour can move onto them. Cats stand on them as on any floor.
// board.paths: [[r, c, colour], ...]
import {CELL, inkOf, isMouse} from '../constants.js';

// Pink is the only colour seen so far whose edge differs from the rim of its holes.
const EDGE = {p: '#ffb1db'};
const FILL = {
  b: '#4087bf',
  p: '#ed8dbf',
  y: '#edc732',
  g: '#97c10e',
  w: '#c1dde3',
  u: '#b36ed3',
  o: '#cf762b',
  r: '#cd5158',
};

function tile([r, c, k]) {
  const edge = EDGE[k] ?? inkOf(k)[0],
    square = (inset, radius, fill) =>
      `<rect x="${c * CELL + inset}" y="${r * CELL + inset}" width="${CELL - 2 * inset}" height="${CELL - 2 * inset}" rx="${radius}" ${fill}/>`;
  // Colours not measured yet: the edge, a little darker.
  return (
    square(3, 9, `fill="${edge}"`) +
    square(6.7, 6, FILL[k] ? `fill="${FILL[k]}"` : `fill="${edge}"`) +
    (FILL[k] ? '' : square(6.7, 6, 'fill="#000" fill-opacity=".16"'))
  );
}

export default {
  name: 'color-path',
  on: board => !!board.paths?.length,
  // Which paths a hole can use is settled at the start and never changes: the real colour of a hidden or cheese-covered hole,
  // and the first, inner colour of a layered one.
  prepare(game) {
    if (game.b.paths?.length) for (const h of game.allHoles) h.path ??= (isMouse(h.k) ? h.layers[0].k : h.k)[0];
  },
  bars: (board, h, r, c) => !!board.paths?.some(([y, x, k]) => y === r && x === c && (h.sand || k !== h.path)),
  floor: board => (board.paths ?? []).map(tile).join(''),
  words: {
    line: {
      path(board, k, cells, {place}) {
        (board.paths ??= []).push(...cells.map(cell => [...place(cell), k]));
      },
    },
  },
};
