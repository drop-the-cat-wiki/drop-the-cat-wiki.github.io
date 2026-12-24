// The build's side of the board code: reads one JSON object from stdin and writes one to stdout. Called by boards.py.
//   in:  maps    {id: {map, set}}               boards written as maps
//        art     [id]                           maps to draw as a picture of their own
//        demos   {id: booster or null}          maps to play with; they must be winnable
//        levels  {number: {board, solution}}    solutions must clear their board
//   out: boards  {id: board}, art {id: svg}, pieces {number: [piece]}, colours, sounds, problems [text]
import {readFileSync} from 'node:fs';
import {Game, NAMES, ground, items, parseMap, piecesOn} from '../theme/board/index.js';
import {SOUNDS} from '../theme/sound.js';

const {maps, art, demos, levels} = JSON.parse(readFileSync(0));
const boards = {},
  problems = [];
for (const [id, spec] of Object.entries(maps)) {
  try {
    boards[id] = parseMap(spec);
  } catch (e) {
    problems.push(`the board of ${id}: ${e.message}`);
  }
}

const drawings = Object.fromEntries(art.filter(id => boards[id]).map(id => [id, picture(boards[id])]));
for (const [id, booster] of Object.entries(demos)) {
  const problem = boards[id] && checkDemo(boards[id], booster);
  if (problem) problems.push(`the board of ${id}: ${problem}`);
}
const pieces = {};
for (const [n, {board, solution}] of Object.entries(levels)) {
  pieces[n] = piecesOn(board);
  const problem = solution && checkSolution(board, solution);
  if (problem) problems.push(`the solution of level ${n}: ${problem}`);
}
console.log(JSON.stringify({boards, art: drawings, pieces, colours: NAMES, sounds: SOUNDS, problems}));

// A small board as a square SVG file. Files shown with <img> cannot load others, so the cats are put inside.
function picture(board) {
  const side = Math.max(board.w, board.h) * 100,
    hasBox = board.boxes.some(b => !b.tower);
  // Flames, boxes and cats on towers stick out of their cells.
  const margin = board.boxes.length ? 26 : board.cats.some(c => c.angry) ? 18 : 4,
    size = side + 2 * margin;
  const body =
    ground(board) +
    items(new Game(board), 'i')
      .map(([, svg, x, y]) => `<g transform="translate(${hasBox ? 0 : x} ${y})">${svg}</g>`)
      .join('');
  const style =
    '.num{font-family:Fredoka,sans-serif;font-weight:700;fill:#fff;text-anchor:middle;paint-order:stroke;stroke-width:7px;stroke-linejoin:round}';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${(board.w * 100 - side) / 2 - margin} ${(board.h * 100 - side) / 2 - margin} ${size} ${size}"><style>${style}</style>${body}</svg>`.replace(
    /href="img\/(cats\/[^"]+)"/g,
    (_, f) =>
      `href="data:image/webp;base64,${readFileSync(new URL('../images/' + f, import.meta.url)).toString('base64')}"`,
  );
}

function checkSolution(board, solution) {
  const game = new Game(board),
    stuck = solution.findIndex(({h, d}) => !game.drag(h, d));
  if (stuck >= 0) return `blocked at step ${stuck + 1} with ${game.left} cats left`;
  return game.left ? `ends with ${game.left} cats left` : '';
}

function checkDemo(board, booster) {
  const game = new Game(board),
    without = winnable(game);
  if (!booster) return {yes: '', no: 'cannot be won', unsure: 'too big to check'}[without];
  if (without !== 'no') return 'can be won without the booster';
  for (let r = 0; r < board.h; r++)
    for (let c = 0; c < board.w; c++) {
      const next = new Game(board);
      if (next.use(booster, r, c) && winnable(next) === 'yes') return '';
    }
  return 'cannot be won with the booster';
}

// Tries all moves, one cell at a time, until the board is clear: 'yes', 'no', or 'unsure' if there are too many positions.
function winnable(start) {
  const LIMIT = 60000;
  // Which hole took a cat makes no difference to what can happen next.
  const position = g =>
    JSON.stringify([g.b.holes, g.b.cats, g.b.boxes, g.b.ties], (key, value) =>
      key === 'by' || key === 'cells' ? undefined : value,
    );
  const seen = new Set([position(start)]);
  for (let edge = [start]; edge.length;) {
    const next = [];
    for (const game of edge) {
      if (!game.left) return 'yes';
      for (let i = 0; i < game.b.holes.length; i++)
        for (const step of [
          [0, 1],
          [1, 0],
          [0, -1],
          [-1, 0],
        ]) {
          const moved = new Game(game.b);
          if (moved.b.holes[i].gone || !moved.drag(i, [step])) continue;
          const key = position(moved);
          if (!seen.has(key)) {
            seen.add(key);
            next.push(moved);
          }
        }
    }
    if (seen.size > LIMIT) return 'unsure';
    edge = next;
  }
  return 'no';
}
