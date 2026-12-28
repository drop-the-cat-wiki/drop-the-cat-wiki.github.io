// The colours of hidden cats on the floor are taken only where the real play proves them. Run with: node tools/test_hidden.mjs
import {execFileSync} from 'node:child_process';
import assert from 'node:assert';

const hole = (r, c, k) => ({r, c, k, need: 1, cells: [[0, 0]]});
const hidden = (r, c) => ({r, c, k: null, veiled: true});
const board = () => ({w: 3, h: 3, walls: [], cats: [hidden(0, 2), hidden(2, 2)], holes: [hole(0, 0, 'r'), hole(2, 0, 'b')], boxes: [], ties: []});
const across = r => [[r + 0.5, 0.5], [r + 0.5, 2.5]];
const solve = way => {
  const read = {1: {board: board(), ways: [{planned: false, drags: [across(0), across(2)], surprises: [], ...way}]}};
  return JSON.parse(execFileSync('node', [new URL('solve.mjs', import.meta.url).pathname], {input: JSON.stringify(read)}))[1];
};

const found = solve({});
assert.ok(found.solution, 'the play fits one colouring');
assert.deepStrictEqual(found.board.cats.map(q => q.k), ['r', 'b']);
assert.ok(!solve({planned: true}).solution, 'a plan was never played and proves nothing');
assert.ok(!solve({drags: [across(0)]}).solution, 'half a play proves nothing');
console.log('hidden cats: ok');
