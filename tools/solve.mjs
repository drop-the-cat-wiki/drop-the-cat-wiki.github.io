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
function textOf(g) {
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
const floorOf = text =>
  sameLetters(
    text
      .split('/')
      .filter(part => !/^[[(<]/.test(part))
      .join('/'),
  );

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
  const pick = (box, near) => {
    const kinds = [...new Set(near.map(j => g.b.holes[j].k))];
    return kinds.length ? (kinds[choose(kinds.length + 1)] ?? null) : null;
  };
  const drag = d => {
    const i = g.holeAt(...d[0].map(Math.floor)),
      steps = stepsOf(d);
    if (i < 0 || !steps || !g.drag(i, steps, pick)) return false;
    done.push({h: i, d: steps, p: d.map(q => q.map(v => +v.toFixed(2)))});
    return true;
  };
  // A drag that was planned for another board: it may find no hole where it begins, or be stopped on the way.
  const dragAstray = d => {
    const steps = stepsOf(d),
      i = g.holeAt(...d[0].map(Math.floor));
    if (i < 0 || !steps) return;
    const trial = new Game(g.b);
    let n = 0;
    while (n < steps.length && !trial.b.holes[i].gone && trial.step(i, ...steps[n])) n++;
    const way = [d[0]];
    for (const [r, c] of steps.slice(0, n)) way.push([way.at(-1)[0] + r, way.at(-1)[1] + c]);
    if (n) drag(way);
  };
  const waiting = surprises.map(s => ({...s, before: floorOf(s.before), got: floorOf(s.got)}));
  for (let n = 0, next = null; n <= drags.length; n++) {
    // The drags of a surprise were played as well, but only the first of them are among `drags`.
    if (!next && waiting.length && textOf(g) === waiting[0].before) next = {...waiting.shift(), n};
    while (next && n === next.n + next.done) {
      // The game sometimes ignores a drag, and then those after it go astray.
      const rest = next.got === next.before ? [] : next.drags.slice(next.done),
        ignored = rest.length ? choose(rest.length + 1) - 1 : -1;
      for (const [i, d] of rest.entries()) {
        if (ignored < 0 || i < ignored) {
          if (!drag(d)) return null;
        } else if (i > ignored) dragAstray(d);
      }
      if (textOf(g) !== next.got) return null;
      next = waiting[0]?.before === next.got ? {...waiting.shift(), n} : null;
    }
    if (n < drags.length && !drag(drags[n])) return null;
  }
  return g.left ? null : {solution: done, queues: found.map(q => q.map(c => c.k || null))};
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
          c.k ||= r.queues[i][j];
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
  const hidden = board.boxes.some(b => b.queue.some(c => !c.k));
  let guess = false;
  for (const w of ways)
    if ((best = solve(board, w))) {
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
