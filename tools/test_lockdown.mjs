// Tests of the Lockdown Hole. Run: node tools/test_lockdown.mjs
import assert from 'node:assert/strict';
import {Game} from '../theme/board/game.js';

// Hole 0 has one cat to take, to its right. Hole 1 stands below it.
const board = {
  w: 3,
  h: 2,
  cats: [{r: 0, c: 1, k: 'r'}],
  holes: [
    {r: 0, c: 0, k: 'r', need: 1, cells: [[0, 0]], lockdown: true},
    {r: 1, c: 0, k: 'u', need: 1, cells: [[0, 0]]},
  ],
};

const g = new Game(board);
assert.equal(g.step(0, 0, 1), true);
assert.equal(g.b.holes[0].gone, true);
assert.equal(g.floor(0, 1), false, 'a full lockdown hole is a wall where it took its last cat');
assert.equal(g.floor(0, 0), true);
assert.equal(g.step(1, -1, 0), true);
assert.equal(g.step(1, 0, 1), false);
assert.equal(new Game(g.b).floor(0, 1), false, 'a copy of the game keeps the wall');
console.log('lockdown: all passed');
