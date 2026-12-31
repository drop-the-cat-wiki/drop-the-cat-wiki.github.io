// Tests of Cheese & Mouse. Run: node tools/test_cheese.mjs
import assert from 'node:assert/strict';
import {Game, piecesOn} from '../theme/board/index.js';

// A plate over a red hole for two, the mouse beside it, then two red cats.
const board = {
  w: 4,
  h: 2,
  cats: [{r: 0, c: 2, k: 'm'}, {r: 0, c: 3, k: 'r'}, {r: 1, c: 3, k: 'r'}],
  holes: [{r: 0, c: 0, k: 'm', need: 1, cells: [[0, 0], [1, 0]], layers: [{k: 'r'}]}],
};
assert.deepEqual(piecesOn({...board, boxes: []}), ['cheese-and-mouse'], 'the plate is not listed as a layer hole');

const g = new Game(board);
assert.equal(g.step(0, 0, 1), true);
assert.equal(g.step(0, 0, 1), true, 'the covered hole takes the mouse');
assert.equal(g.b.holes[0].k, 'r');
assert.equal(g.b.holes[0].need, 2);
assert.equal(g.step(0, 0, 1), true);
assert.equal(g.left, 0);

const covered = new Game({...board, cats: [{r: 0, c: 1, k: 'r'}]});
assert.equal(covered.step(0, 0, 1), false, 'a covered hole takes no cat');

const iced = new Game({...board, h: 3, holes: [...board.holes, {r: 2, c: 0, k: 'r', need: 1, cells: [[0, 0]], ice: 2}]});
iced.step(0, 0, 1);
iced.step(0, 0, 1);
assert.equal(iced.b.holes[1].ice, 2, 'the mouse does not count for the ice');
iced.step(0, 0, 1);
assert.equal(iced.b.holes[1].ice, 1, 'the full hole counts');

// The white plate does not take the black mouse, and the black one does not take the white.
for (const [plate, mouse, fits] of [['m', 'M', false], ['M', 'm', false], ['M', 'M', true]]) {
  const two = new Game({...board, cats: [{r: 0, c: 1, k: mouse}], holes: [{...board.holes[0], k: plate}]});
  assert.equal(two.step(0, 0, 1), fits, `${plate} takes ${mouse}`);
}
console.log('cheese: all passed');
