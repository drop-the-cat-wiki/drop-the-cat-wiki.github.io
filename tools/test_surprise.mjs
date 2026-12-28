// A surprise in a recorded play, on a board with a barricade (level 921). Run with: node tools/test_surprise.mjs
import {execFileSync} from 'node:child_process';
import assert from 'node:assert';

const hole = (r, c, k) => ({r, c, k, need: 1, cells: [[0, 0]]});
const board = {
  w: 4,
  h: 2,
  walls: [],
  cats: [{r: 0, c: 3, k: 'r'}, {r: 1, c: 1, k: 'b'}],
  holes: [hole(0, 0, 'r'), hole(1, 0, 'b')],
  boxes: [],
  ties: [],
  barricades: [{block: [1, 3], cells: [[1, 2]]}],
};
const right = (r, c, n) => [[r + 0.5, c + 0.5], [r + 0.5, c + n + 0.5]];
// The first drag was counted as done, but the phone lost it. The reader writes the barricade and its block as '#'.
const start = 'A..a/Bb##';
const way = {
  planned: false,
  drags: [right(0, 0, 1), right(0, 0, 3), right(1, 0, 1)],
  surprises: [{before: start, got: start, done: 1, at: 0, drags: [right(0, 0, 1)]}],
};
const out = execFileSync('node', [new URL('solve.mjs', import.meta.url).pathname], {input: JSON.stringify({1: {board, ways: [way]}})});
assert.strictEqual(JSON.parse(out)[1].solution?.length, 2, 'the lost drag is left out and the rest wins');
console.log('surprise: ok');
