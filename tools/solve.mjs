// Turns recorded plays into solutions, by replaying them through the rules. Called by import_levels.py.
//   in:  {number: {board, ways: [{planned, drags: [[[row, col], ...], ...], surprises}, ...]}}, see plays() there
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
// The floor of a board as the solver project writes it: capitals for holes, small letters for cats, rows joined by '/'.
function floorOf(g) {
  const rows = [];
  for (let r = 0; r < g.b.h; r++) {
    let row = '';
    for (let c = 0; c < g.b.w; c++) {
      const h = g.b.holes[g.holeAt(r, c)];
      row += !g.floor(r, c) ? '#' : h ? (h.sand ? '~' : letter(h.k).toUpperCase()) : letter(g.catAt(r, c)?.k);
    }
    rows.push(row);
  }
  return sameLetters(rows.join('/'));
}
// Colours with and without a star count as two.
const letter = k => (k ? String.fromCharCode(97 + 'wkbnrpugyo'.indexOf(k[0]) + (k[1] ? 10 : 0)) : '.');
// Names the colours in the order in which they come up, because each reading of a board has letters of its own.
function sameLetters(text) {
  const names = [];
  return text.replace(/[a-z]/gi, ch => {
    const small = ch.toLowerCase();
    if (!names.includes(small)) names.push(small);
    const name = String.fromCharCode(97 + names.indexOf(small));
    return ch === small ? name : name.toUpperCase();
  });
}
// Whether the board can be the one of a text by the solver project. After the floor it has a part for each box, such as
// [0,3 x4] with row, column and number of cats. Cats may still have been jumping, so a box can have fewer by now.
function isBoard(g, text) {
  const parts = text.split('/'),
    left = new Map(
      parts
        .map(part => part.match(/^\[(.*) x(\d+)\]$/))
        .filter(Boolean)
        .map(m => [m[1], +m[2]]),
    );
  return (
    g.b.boxes.every(b => b.queue.length <= (left.get(`${b.r},${b.c}`) ?? 0)) &&
    floorOf(g) === sameLetters(parts.filter(part => !/^[[(<]/.test(part)).join('/'))
  );
}
// What cats have to hold to open locks, cut ropes and break scratchers, but nobody is seen with.
function unseen(board) {
  const missing = [];
  const holes = board.holes.flatMap(h => [h, ...(h.under?.holes ?? [])]),
    cats = [...board.cats, ...board.holes.flatMap(h => h.under?.cats ?? []), ...board.boxes.flatMap(b => b.queue)];
  const count = (field, value, n) => {
    for (let i = cats.filter(q => q[field] === value).length; i < n; i++) missing.push({[field]: value});
  };
  for (const h of holes) {
    if (h.lock) count('key', h.lock.key, h.lock.n);
    if (h.rope) count('cut', h.rope.key, h.rope.n);
    if (h.hands) count('key', 'hand', h.hands);
  }
  return missing;
}

// `choices` says which way to take at each doubt. `counts` is filled with how many ways there were.
function replay(board, {drags, surprises}, choices, counts) {
  const g = new Game(board),
    found = g.b.boxes.map(b => [...b.queue]),
    done = [];
  let at = 0;
  const choose = ways => {
    counts[at] = ways;
    return choices[at++] ?? 0;
  };
  // Only of the first cat in a box can the reader tell what it holds.
  for (const thing of unseen(board)) {
    const free = found.flatMap(q => q.slice(1)).filter(q => !q.key && !q.cut);
    if (!free.length) return null;
    Object.assign(free[choose(free.length)], thing);
  }
  const pick = (box, near) => {
    const kinds = [...new Set(near.map(j => g.b.holes[j].k))];
    if (!kinds.length) return null;
    return kinds[choose(kinds.length + 1)] ?? null;
  };
  const drag = d => {
    const i = g.holeAt(...d[0].map(Math.floor)),
      steps = stepsOf(d);
    if (i < 0 || !steps || !g.drag(i, steps, pick)) return false;
    done.push({h: i, d: steps, p: d.map(q => q.map(v => +v.toFixed(2)))});
    return true;
  };
  // A drag that was planned for another board: it may find no hole where it begins, or be stopped on the way.
  const dragAstray = (d, most) => {
    const steps = stepsOf(d),
      i = g.holeAt(...d[0].map(Math.floor));
    if (i < 0 || !steps) return;
    const trial = new Game(g.b),
      way = [d[0]],
      behind = [0, 0]; // how far the finger is ahead of the hole
    const move = (r, c) => {
      if (trial.b.holes[i].gone || !trial.step(i, r, c)) return false;
      way.push([way.at(-1)[0] + r, way.at(-1)[1] + c]);
      behind[0] -= r;
      behind[1] -= c;
      return true;
    };
    for (const [r, c] of steps.slice(0, most)) {
      behind[0] += r;
      behind[1] += c;
      // Where something is in the way, the hole slides along it after the finger.
      while ((behind[0] && move(Math.sign(behind[0]), 0)) || (behind[1] && move(0, Math.sign(behind[1]))));
    }
    if (way.length > 1) drag(way);
  };
  const waiting = [...surprises];
  for (let n = 0, next = null; n <= drags.length; n++) {
    // The drags of a surprise were played as well, but only the first of them are among `drags`.
    if (!next && waiting.length && isBoard(g, waiting[0].before)) next = {...waiting.shift(), n};
    while (next && n === next.n + next.done) {
      // The game sometimes ignores a drag, or lets go of the hole on the way, and then those after it go astray.
      const rest = next.got === next.before ? [] : next.drags.slice(next.done),
        faults = rest.flatMap((d, i) => (stepsOf(d) ?? []).map((_, cells) => ({i, cells}))),
        // The first way is that all went well, the second that a cat was not as expected, and stood in the way.
        fault = rest.length ? [null, {i: 0, cells: Infinity}, ...faults][choose(faults.length + 2)] : null;
      for (const [i, d] of rest.entries()) {
        if (!fault || i < fault.i) {
          if (!drag(d)) return null;
        } else dragAstray(d, i === fault.i ? fault.cells : Infinity);
      }
      if (!isBoard(g, next.got)) return null;
      next = waiting.length && isBoard(g, waiting[0].before) ? {...waiting.shift(), n} : null;
    }
    if (n < drags.length && !drag(drags[n])) return null;
  }
  return g.left ? null : {solution: done, queues: found};
}
function solve(board, way) {
  let choices = [];
  for (let n = 0; n < 20000; n++) {
    const counts = [],
      r = replay(board, way, choices, counts);
    // While a colour was unknown, the cat may have stayed in its box although a hole was open to it. So the play has to
    // work once more with all colours known.
    if (r) {
      const known = structuredClone(board);
      known.boxes.forEach((b, i) =>
        b.queue.forEach((c, j) => {
          Object.assign(c, r.queues[i][j]);
        }),
      );
      const g = new Game(known);
      if (r.solution.every(({h, d}) => g.drag(h, d)) && !g.left) return r;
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
  const cats = new Game(board).left,
    holes = board.holes.flatMap(h => [h, ...(h.under?.holes ?? [])]);
  const under = holes.flatMap(h => (h.layers ?? []).map(l => [h, l])),
    need = holes.reduce((n, h) => n + (h.need || 0), 0) + under.reduce((n, [h]) => n + h.cells.length, 0);
  if (need > cats && under.length === 1) under[0][1].need = under[0][0].cells.length - (need - cats);
  let best = null;
  // A plan was never played, so where cats are hidden it is only a guess, and is marked as one.
  const hidden = board.boxes.some(b => b.queue.some(c => !c.k)) || unseen(board).length > 0;
  let guess = false;
  for (const w of ways)
    if ((best = solve(board, w))) {
      guess = w.planned && hidden;
      break;
    }
  if (best)
    board.boxes.forEach((b, i) =>
      b.queue.forEach((c, j) => {
        const known = !!c.k;
        Object.assign(c, best.queues[i][j]);
        if (guess && !known) c.guess = true;
      }),
    );
  out[level] = {
    board,
    ...(best ? {solution: best.solution.map(({h, d, p}) => ({h, d, p})), ...(guess ? {guess} : {})} : {}),
  };
}
console.log(JSON.stringify(out));
