// Tests of what counts what: keys, paws, dynamite, paths, and holes under a scratcher. Run: node tools/test_counts.mjs
import assert from 'node:assert/strict';
import {Game} from '../theme/board/index.js';

const hole = (r, c, k, more = {}) => ({r, c, k, need: 1, cells: [[0, 0]], ...more});
const board = (holes, cats = [], extra = {}) => ({w: 6, h: 2, walls: [], cats, holes, boxes: [], ties: [], ...extra});

const tests = {
  'one key opens one padlock, the first': () => {
    const lock = () => ({lock: {key: 'y', n: 1}}),
      g = new Game(board([hole(0, 0, 'r'), hole(1, 4, 'b', lock()), hole(1, 5, 'g', lock())], [{r: 0, c: 1, k: 'r', key: 'y'}]));
    assert.ok(g.drag(0, [[0, 1]]));
    assert.deepEqual(g.b.holes.slice(1).map(h => h.lock.n), [0, 1]);
  },
  'one paw goes to one block': () => {
    const block = c => hole(1, c, 'w', {need: 0, hands: 1});
    for (const [paws, left] of [[undefined, [0, 1]], ['last', [1, 0]]]) {
      const g = new Game(board([hole(0, 0, 'r'), block(4), block(5)], [{r: 0, c: 1, k: 'r', key: 'hand'}], {paws}));
      assert.ok(g.drag(0, [[0, 1]]));
      assert.deepEqual(g.b.holes.slice(1).map(h => h.hands), left);
    }
  },
  'dynamite goes off in the middle of a drag': () => {
    // Red and blue are sewn together, and red gets full first.
    const go = n => new Game(board([hole(0, 0, 'r'), hole(1, 0, 'b', {dynamite: n})], [{r: 0, c: 1, k: 'r'}, {r: 1, c: 1, k: 'b'}], {ties: [[0, 1]]})).drag(0, [[0, 1]]);
    assert.equal(go(1), false);
    assert.equal(go(2), true);
  },
  'a hole under a scratcher counts down': () => {
    const g = new Game(board([hole(0, 0, 'r'), hole(1, 5, 'w', {need: 0, hands: 1, under: {cats: [], holes: [hole(1, 5, 'b', {ice: 2})]}})], [{r: 0, c: 1, k: 'r'}]));
    assert.ok(g.drag(0, [[0, 1]]));
    assert.equal(g.b.holes[1].under.holes[0].ice, 1);
  },
  'a hidden hole crosses the path of its real colour, a layered one that of its first': () => {
    const on = (h, k) => new Game(board([h], [], {paths: [[0, 1, k]]})).step(0, 0, 1);
    assert.equal(on(hole(0, 0, 'r', {hidden: 3}), 'r'), true);
    assert.equal(on(hole(0, 0, 'r', {hidden: 3}), 'b'), false);
    assert.equal(on(hole(0, 0, 'm', {layers: [{k: 'r'}]}), 'r'), true);
    const g = new Game(board([hole(0, 0, 'r', {layers: [{k: 'b'}]})], [{r: 0, c: 1, k: 'r'}], {paths: [[0, 2, 'r'], [0, 3, 'b']]}));
    assert.ok(g.drag(0, [[0, 1]]));
    assert.equal(g.step(0, 0, 1), true);
    assert.equal(g.step(0, 0, 1), false);
  },
  'the cat beside a full lockdown hole stays where it is': () => {
    const g = new Game(board([hole(0, 1, 'r', {lockdown: true, bowl: {k: 'b', dr: 0, dc: -1}})], [{r: 0, c: 2, k: 'r'}]));
    assert.ok(g.drag(0, [[0, 1]]));
    assert.ok(g.catAt(0, 1), 'the cat is not beside the plate');
  },
};
for (const [name, test] of Object.entries(tests)) {
  test();
  console.log('ok', name);
}
