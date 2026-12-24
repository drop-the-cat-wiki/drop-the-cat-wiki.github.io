// Turns recorded plays into solutions, by replaying them through the rules. Called by import_levels.py.
//   in:  {number: {board, ways: [{planned, drags: [[[row, col], ...], ...]}, ...]}}
//   out: {number: {board, solution, guess}}, without a solution if no play clears the board
// The colours of cats hidden in boxes are found on the way: where more than one fits, one is tried, and the next if the play fails.
import {Game} from '../theme/board/index.js';
import {readFileSync} from 'node:fs';

// [[row, col], ...] along a drag -> single steps, or null if it is not made of straight lines.
function stepsOf(points) {
  const out = [];
  for (let i = 1; i < points.length; i++) {
    const dy = Math.round(points[i][0] - points[i - 1][0]),
      dx = Math.round(points[i][1] - points[i - 1][1]);
    if (dy && dx) return null;
    for (let n = 0; n < Math.abs(dy + dx); n++) out.push([Math.sign(dy), Math.sign(dx)]);
  }
  return out;
}
// `choices` says which of the possible colours to take at each doubt. `counts` is filled with how many there were.
function replay(board, drags, choices, counts) {
  const g = new Game(board),
    found = g.b.boxes.map(b => [...b.queue]),
    done = [];
  let at = 0;
  const pick = (box, near) => {
    const kinds = [...new Set(near.map(j => g.b.holes[j].k))];
    if (!kinds.length) return null;
    counts[at] = kinds.length + 1;
    return kinds[choices[at++] ?? 0] ?? null;
  };
  for (const d of drags) {
    const [r, c] = d[0].map(Math.floor),
      i = g.holeAt(r, c),
      steps = stepsOf(d);
    if (i < 0 || !steps) return {left: g.left, why: 'no hole there'};
    if (!g.drag(i, steps, pick)) return {left: g.left, why: 'blocked'};
    done.push({h: i, d: steps, p: d.map(q => q.map(v => +v.toFixed(2)))});
  }
  counts.length = at;
  return {left: g.left, solution: g.left ? null : done, queues: found.map(q => q.map(c => c.k || null))};
}
function solve(board, drags) {
  let choices = [];
  for (let n = 0; n < 20000; n++) {
    const counts = [],
      r = replay(board, drags, choices, counts);
    // While a colour was unknown, the cat may have stayed in its box although a hole was open to it. So the play has to
    // work once more with all colours known.
    if (r.solution) {
      const known = structuredClone(board);
      known.boxes.forEach((b, i) =>
        b.queue.forEach((c, j) => {
          c.k ||= r.queues[i][j];
        }),
      );
      if (replay(known, drags, [], []).solution) return r;
    }
    let i = counts.length - 1;
    while (i >= 0 && (choices[i] ?? 0) + 1 >= counts[i]) i--;
    if (i < 0) return null;
    choices = [...counts.keys()].slice(0, i + 1).map(k => choices[k] ?? 0);
    choices[i]++;
  }
  return null;
}
const out = {};
for (const [level, {board, ways}] of Object.entries(JSON.parse(readFileSync(0)))) {
  // A layer nobody has seen may need fewer cats than the hole has cells. If there is only one, the number of cats tells.
  const cats = board.cats.length + board.boxes.reduce((n, b) => n + b.queue.length, 0);
  const under = board.holes.flatMap(h => (h.layers ?? []).map(l => [h, l])),
    need = board.holes.reduce((n, h) => n + (h.need || 0), 0) + under.reduce((n, [h]) => n + h.cells.length, 0);
  if (need > cats && under.length === 1) under[0][1].need = under[0][0].cells.length - (need - cats);
  let best = null;
  // A plan was never played, so where cats are hidden it is only a guess, and is marked as one.
  const hidden = board.boxes.some(b => b.queue.some(c => !c.k));
  let guess = false;
  for (const w of ways)
    if ((best = solve(board, w.drags))) {
      guess = w.planned && hidden;
      break;
    }
  if (best)
    board.boxes.forEach((b, i) =>
      b.queue.forEach((c, j) => {
        if (!c.k) {
          c.k = best.queues[i][j];
          if (guess) c.guess = true;
        }
      }),
    );
  out[level] = {
    board,
    ...(best ? {solution: best.solution.map(({h, d, p}) => ({h, d, p})), ...(guess ? {guess} : {})} : {}),
  };
}
console.log(JSON.stringify(out));
