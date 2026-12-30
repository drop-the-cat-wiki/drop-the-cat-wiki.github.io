// Tests of the cat in a bowl (the Carrier Hole). Run: node tools/test_carrier.mjs
// The small boards check each rule on its own; level 850 is checked with the five drags that were played by hand on it
// (levels/L850.json), by the same solver the importer uses.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {Game} from '../theme/board/game.js';

const board = (holes, cats = [], extra = {}) => ({w: 3, h: 3, walls: [], cats, holes, boxes: [], ties: [], ...extra});
const hole = (r, c, k, need, cells = [[0, 0]], more = {}) => ({r, c, k, need, cells, ...more});

// The carrier at (1, 1) has its bowl above it, at (0, 1). Moving it left puts the bowl on (0, 0), the hole of colour u.
function bowlBeside(bowlColour, extra = {}) {
  return board([hole(0, 0, 'u', 1), hole(1, 1, 'r', 1, [[0, 0]], {bowl: {k: bowlColour, dr: -1, dc: 0}, ...extra})]);
}

const tests = {
  'a bowl cat that falls as its own hole is full is counted once': () => {
    const g = new Game({
      w: 4, h: 2, walls: [], ties: [], boxes: [],
      cats: [{r: 1, c: 1, k: 'w'}],
      holes: [
        {r: 0, c: 0, k: 'g', need: 1, cells: [[0, 0]]},
        {r: 0, c: 2, k: 'w', need: 1, cells: [[0, 0], [1, 0]], bowl: {k: 'g', dr: 0, dc: -1}},
      ],
    });
    assert.ok(g.drag(1, [[0, -1]]));
    assert.equal(g.left, 0);
  },
  'scissors held by a cat in a bowl cut the rope': () => {
    const g = new Game({
      w: 4, h: 2, walls: [], ties: [], boxes: [],
      cats: [{r: 1, c: 0, k: 'w'}],
      holes: [
        {r: 0, c: 0, k: 'g', need: 1, cells: [[0, 0]]},
        {r: 0, c: 2, k: 'w', need: 1, cells: [[0, 0]], bowl: {k: 'g', dr: 0, dc: -1, cut: 'y'}},
        {r: 1, c: 3, k: 'w', need: 0, sand: true, cells: [[0, 0]], rope: {key: 'y', n: 1}},
      ],
    });
    assert.ok(g.drag(0, [[0, 1]]));
    assert.ok(g.b.holes[2].gone, 'the rope is still there');
  },
  'a bowl falls into a standing hole of its colour, and the carrier goes on': () => {
    const g = new Game(bowlBeside('u'));
    assert.equal(g.step(1, 0, -1), true);
    assert.equal(g.b.holes[1].c, 0);
    assert.equal(g.b.holes[1].bowl, null);
    assert.equal(g.b.holes[0].gone, true);
    assert.equal(g.fell.at(-1).k, 'u');
  },
  'a bowl of another colour is blocked, and nothing moves': () => {
    const g = new Game(bowlBeside('r'));
    assert.equal(g.step(1, 0, -1), false);
    assert.equal(g.b.holes[1].c, 1);
    assert.deepEqual(g.b.holes[1].bowl, {k: 'r', dr: -1, dc: 0});
    assert.equal(g.b.holes[0].gone, undefined);
  },
  'a fence between the bowl and the hole blocks it': () => {
    const g = new Game(board([hole(0, 0, 'u', 1, [[0, 0]], {gates: [[0, 0, 'left']]}), hole(1, 1, 'r', 1, [[0, 0]], {bowl: {k: 'u', dr: -1, dc: 0}})]));
    assert.equal(g.step(1, 0, -1), false);
    assert.equal(g.b.holes[1].c, 1);
  },
  'a bowl with a key counts it for the lock when the cat falls': () => {
    const g = new Game(board([hole(0, 0, 'u', 1, [[0, 0]], {lock: {key: 'w', n: 1}}), hole(1, 1, 'r', 1, [[0, 0]], {bowl: {k: 'u', dr: -1, dc: 0, key: 'w'}})]));
    assert.equal(g.step(1, 0, -1), true);
    assert.equal(g.b.holes[0].lock.n, 0);
  },
  'a hole that is full first leaves its bowl cat on the floor where the bowl was': () => {
    const g = new Game(board([hole(1, 1, 'r', 1, [[0, 0]], {bowl: {k: 'u', dr: -1, dc: 0}})], [{r: 1, c: 0, k: 'r'}]));
    assert.equal(g.step(0, 0, -1), true);
    assert.equal(g.b.holes[0].gone, true);
    assert.equal(g.b.holes[0].bowl, null);
    assert.deepEqual(g.b.cats.filter(q => !q.gone).map(q => [q.r, q.c, q.k]), [[0, 1, 'u']]);
  },
  'a floor cat under the bowl blocks it': () => {
    const g = new Game(board([hole(1, 1, 'r', 1, [[0, 0]], {bowl: {k: 'u', dr: -1, dc: 0}})], [{r: 0, c: 0, k: 'u'}]));
    assert.equal(g.step(0, 0, -1), false);
  },
  'level 850 is solved with the bowls: the five hand drags are a solution the solver finds': () => {
    // Hole 0 (purple) carries a pink cat, hole 1 (white) a purple cat, hole 2 (pink) a white cat.
    const grid = {left: 73.3, top: 600, pitch: 133.33};
    const drags = [
      '540 1200 407 1200 407 1333 407 1467 540 1467 540 1600',
      '273 1600 273 1467 273 1333 407 1333 540 1333 673 1333 807 1333 807 1200 807 1067 807 933',
      '673 800 673 933 807 933 807 1067 807 1200 807 1333 807 1467',
      '540 1467 540 1333 540 1200 540 1067 540 933 540 800 540 667',
      '807 667 807 800 673 800 540 800 407 800 273 800 140 800 140 667 140 800 140 933',
    ].map(d => {
      const v = d.split(' ').map(Number), points = [];
      for (let i = 0; i < v.length; i += 2) points.push([(v[i + 1] - grid.top) / grid.pitch, (v[i] - grid.left) / grid.pitch]);
      return points;
    });
    const level850 = {
      w: 7,
      h: 8,
      walls: [],
      cats: [
        {r: 0, c: 0, k: 'u'}, {r: 0, c: 3, k: 'w'}, {r: 1, c: 0, k: 'u'}, {r: 2, c: 0, k: 'u'},
        {r: 5, c: 6, k: 'p'}, {r: 6, c: 6, k: 'p'}, {r: 7, c: 3, k: 'w'}, {r: 7, c: 4, k: 'w'}, {r: 7, c: 6, k: 'p'},
      ],
      holes: [
        {r: 0, c: 5, k: 'u', need: 4, cells: [[0, 0], [0, 1], [1, 1], [2, 1]], bowl: {k: 'p', dr: 2, dc: 0}},
        {r: 3, c: 2, k: 'w', need: 4, cells: [[0, 1], [1, 1], [1, 2], [1, 0]], bowl: {k: 'u', dr: 0, dc: 0}},
        {r: 5, c: 0, k: 'p', need: 4, cells: [[0, 0], [1, 0], [2, 0], [2, 1]], bowl: {k: 'w', dr: 0, dc: 1}},
      ],
      boxes: [],
      ties: [],
    };
    const out = JSON.parse(execFileSync('node', [fileURLToPath(new URL('./solve.mjs', import.meta.url))], {
      input: JSON.stringify({850: {board: level850, ways: [{planned: false, drags, surprises: []}]}}),
    }));
    assert.ok(out[850]?.solution?.length > 0, 'no solution for level 850');
  },
};

let failed = 0;
for (const [name, test] of Object.entries(tests)) {
  try {
    test();
    console.log('ok   ', name);
  } catch (e) {
    failed++;
    console.log('FAIL ', name, '\n     ', e.message.split('\n').slice(0, 6).join('\n      '));
  }
}
if (failed) process.exit(1);
