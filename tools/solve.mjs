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
// Whether the board can be the one of a text by the solver project: the floor in rows joined by '/', with capitals for
// holes and small letters for cats, and then a part for each box, such as [0,3 x4] with row, column and number of cats.
// Only the places count. Each reading of a board has letters of its own, and guesses the colours nobody can see.
// Cats may still have been jumping, so a box can have fewer by now.
function isBoard(g, text) {
  const parts = text.split('/'),
    rows = parts.filter(part => !/^[[(<{]/.test(part)),
    left = new Map(
      parts
        .map(part => part.match(/^\[(.*) x(\d+)\]$/))
        .filter(Boolean)
        .map(m => [m[1], +m[2]]),
    );
  if (!g.b.boxes.every(b => b.queue.length <= (left.get(`${b.r},${b.c}`) ?? 0))) return false;
  const seen = new Map(); // the letter of each hole
  return rows.every((row, r) =>
    [...row].every((ch, c) => {
      const i = g.holeAt(r, c),
        h = g.b.holes[i];
      if (!g.floor(r, c)) return ch === '#';
      // A barricade and its block are shut too, although the floor goes on under them.
      if (g.b.barricades?.some(({block, cells}) => [block, ...cells].some(([y, x]) => y === r && x === c))) return ch === '#' || ch === '=';
      if (!h) return g.catAt(r, c) ? /[a-z!]/.test(ch) : ch === '.';
      if (!seen.has(i)) seen.set(i, ch);
      return seen.get(i) === ch && (h.ice > 0 ? /[A-Z~]/ : h.sand || h.hands ? /[~=]/ : /[A-Z]/).test(ch);
    }),
  );
}
// The cells of the cats on the floor of such a text, as 'r,c'.
function catsOf(text) {
  const rows = text.split('/').filter(part => !/^[[(<{]/.test(part));
  return new Set(rows.flatMap((row, r) => [...row].flatMap((ch, c) => (/[a-z!]/.test(ch) ? [r + ',' + c] : []))));
}

// How many holes of each shape: of a text, or of a game with those that a scratcher still hides.
function shapesOf(holes) {
  const shapes = new Map();
  for (const cells of holes) {
    const top = Math.min(...cells.map(q => q[0])),
      left = Math.min(...cells.map(q => q[1])),
      shape = cells
        .map(([r, c]) => [r - top, c - left].join())
        .sort()
        .join(' ');
    shapes.set(shape, (shapes.get(shape) ?? 0) + 1);
  }
  return shapes;
}
// The cells of each hole in a text. None at all if its letters are for colours, as then two holes can share one.
function holesOf(text) {
  const holes = {};
  text
    .split('/')
    .filter(part => !/^[[(<{]/.test(part))
    .forEach((row, r) => [...row].forEach((ch, c) => /[A-Z]/.test(ch) && (holes[ch] ??= []).push([r, c])));
  const whole = cells => {
    const [first, ...rest] = cells,
      joined = [first];
    for (const [r, c] of joined)
      for (let i = rest.length - 1; i >= 0; i--)
        if (Math.abs(rest[i][0] - r) + Math.abs(rest[i][1] - c) === 1) joined.push(...rest.splice(i, 1));
    return !rest.length;
  };
  return Object.values(holes).every(whole) ? Object.values(holes) : [];
}

// What cats have to hold to open locks, cut ropes and break scratchers, but nobody is seen with.
function unseen(board) {
  const missing = [];
  const holes = board.holes.flatMap(h => [h, ...(h.under?.holes ?? [])]),
    cats = [...board.cats, ...holes.flatMap(h => [...(h.under?.cats ?? []), ...(h.bowl ? [h.bowl] : [])]), ...board.boxes.flatMap(b => b.queue)];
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

// Everything about a game that can differ between two ways to play it.
const keyOf = g => JSON.stringify([g.b.holes, g.b.cats.map(q => !!q.gone), g.b.boxes.map(b => b.queue)]);

// Whether there is still a place for every cat. What is known of the hidden ones is in `not`: the colours they are not.
function canEnd(g) {
  const places = {},
    unknown = [];
  const count = (k, n) => {
    places[k] = (places[k] ?? 0) + n;
  };
  for (const h of g.b.holes.flatMap(h => [h, ...(h.under?.holes ?? [])])) {
    if (h.gone || h.sand) continue;
    count(h.k, h.need ?? h.cells.length);
    for (const layer of h.layers ?? []) count(layer.k, layer.need ?? h.cells.length);
  }
  const waiting = [
    ...g.b.cats.filter(q => !q.gone),
    ...g.b.holes.flatMap(h => h.under?.cats ?? []),
    ...g.b.boxes.flatMap(b => b.queue),
    ...g.b.holes.filter(h => !h.gone && h.bowl).map(h => h.bowl), // a cat in a bowl waits for its hole
  ];
  for (const q of waiting) q.k ? count(q.k, -1) : unknown.push(q);
  const free = Object.keys(places).filter(k => places[k] > 0);
  return Object.values(places).every(n => n >= 0) && unknown.every(q => free.some(k => !q.not?.includes(k)));
}

// Makes one drag on copies of a game, one for each way in which the hidden cats in front of the holes can turn out.
// `follow` is for a drag that was planned for another board: it slides along what is in its way, or finds no hole at all.
function* dragged({g, done}, points, {follow = false, batch} = {}) {
  let steps = stepsOf(points);
  const i = g.holeAt(...points[0].map(Math.floor));
  if (i < 0 || !steps) {
    if (follow) yield {g, done};
    return;
  }
  if (follow) steps = slide(g, i, steps);
  if (!steps.length) {
    yield {g, done};
    return;
  }
  const way = [points[0]];
  for (const [r, c] of steps) way.push([way.at(-1)[0] + r, way.at(-1)[1] + c]);
  const p = (follow ? way : points).map(q => q.map(v => +v.toFixed(2)));
  let choices = [];
  while (choices) {
    const copy = new Game(g.b),
      counts = [];
    let at = 0;
    const pick = (box, near) => {
      const cat = box.queue[0],
        kinds = [...new Set(near.map(j => copy.b.holes[j].k))].filter(k => !cat.not?.includes(k));
      if (!kinds.length) return null;
      counts[at] = kinds.length + 1;
      const kind = kinds[choices[at++] ?? 0] ?? null;
      if (!kind) cat.not = [...(cat.not ?? []), ...kinds].sort(); // it would have jumped
      return kind;
    };
    if (!copy.drag(i, steps, pick)) return;
    if (canEnd(copy)) yield {g: copy, done: [...done, {h: i, d: steps, p, batch}]};
    choices = after(choices, counts);
  }
}
// The next list of choices, if the last had `counts` ways to go at each. Null after the last one.
function after(choices, counts) {
  let i = counts.length - 1;
  while (i >= 0 && (choices[i] ?? 0) + 1 >= counts[i]) i--;
  if (i < 0) return null;
  const next = [...counts.keys()].slice(0, i + 1).map(k => choices[k] ?? 0);
  next[i]++;
  return next;
}
// The steps a hole really makes when the finger goes these ways and something may be in between.
function slide(g, i, steps) {
  const trial = new Game(g.b),
    made = [],
    ahead = [0, 0]; // from the hole to the finger
  const move = (r, c) => {
    if (trial.b.holes[i].gone || !trial.step(i, r, c)) return false;
    made.push([r, c]);
    ahead[0] -= r;
    ahead[1] -= c;
    return true;
  };
  for (const [r, c] of steps) {
    ahead[0] += r;
    ahead[1] += c;
    while ((ahead[0] && move(Math.sign(ahead[0]), 0)) || (ahead[1] && move(0, Math.sign(ahead[1]))));
  }
  return made;
}

// What the game can make of a drag when it does not follow the finger all the way: it ignores the drag, lets go of the
// hole early, or cuts off a place where the finger goes somewhere and straight back.
// Let go halfway into a cell, a hole already takes the cat there, and then jumps back.
function faultsOf(points) {
  const steps = stepsOf(points) ?? [],
    cells = [points[0]];
  for (const [r, c] of steps) cells.push([cells.at(-1)[0] + r, cells.at(-1)[1] + c]);
  const out = [null];
  for (let n = 1; n < steps.length; n++) {
    let wide = 0;
    while (n - wide > 0 && n + wide < steps.length && steps[n - wide - 1].every((v, k) => v === -steps[n + wide][k])) {
      wide++;
      out.push([...cells.slice(0, n - wide + 1), ...cells.slice(n + wide + 1)]);
    }
  }
  for (let n = steps.length - 1; n > 0; n--) out.push(cells.slice(0, n + 1));
  for (let n = steps.length; n > 0; n--) out.push([...cells.slice(0, n + 1), cells[n - 1]]);
  return out;
}

const FAULTS = 3; // at most so many in one batch
const LIMIT = 400000; // drags to try for one level, some minutes

// All boards that a batch can have led to and that look like `got`, those with the fewest faults first.
function* played(from, drags, got, batch, budget) {
  const ends = new Set(),
    stay = catsOf(got),
    shapes = [...shapesOf(holesOf(got))];
  // What is on the board at the end must not be gone before.
  const lost = g => {
    if (g.b.cats.some(q => q.gone && stay.has(q.r + ',' + q.c))) return true;
    const left = shapesOf(
      g.b.holes
        .filter(h => !h.gone)
        .flatMap(h => [h, ...(h.under?.holes ?? [])])
        .map(h => h.cells),
    );
    return shapes.some(([shape, n]) => n > (left.get(shape) ?? 0));
  };
  for (let most = 0; most <= FAULTS; most++) {
    const seen = new Map(); // board and place in the batch -> faults still allowed there
    const go = function* (node, n, faults) {
      if (budget.left-- < 0) return;
      if (lost(node.g)) return;
      const key = n + keyOf(node.g);
      if ((seen.get(key) ?? -1) >= faults) return;
      seen.set(key, faults);
      if (n === drags.length) {
        if (!ends.has(key) && isBoard(node.g, got)) {
          ends.add(key);
          yield node;
        }
        return;
      }
      for (const next of dragged(node, drags[n], {follow: true, batch})) yield* go(next, n + 1, faults);
      if (!faults) return;
      for (const points of faultsOf(drags[n]))
        if (!points) yield* go(node, n + 1, faults - 1);
        else for (const next of dragged(node, points, {follow: true, batch})) yield* go(next, n + 1, faults - 1);
    };
    yield* go(from, 0, most);
  }
}

// The whole play from drag n on: yields every way in which it clears the board.
function* replay(node, {drags, surprises}, n, batch, budget) {
  if (budget.left < 0) return;
  // From the same board on, the same drags fail again.
  const key = [n, batch, keyOf(node.g)].join();
  if (budget.failed.has(key)) return;
  budget.failed.add(key);
  const next = surprises[batch];
  // The drags of a surprise were played as well, but only the first `done` of them are among `drags`.
  if (next && (next.at ?? n) === n && isBoard(node.g, next.before)) {
    let nodes = [node];
    for (const d of drags.slice(n, n + next.done)) nodes = nodes.flatMap(x => [...dragged(x, d, {batch})]);
    const rest = next.got === next.before ? [] : next.drags.slice(next.done);
    for (const x of nodes)
      for (const end of played(x, rest, next.got, batch, budget))
        yield* replay(end, {drags, surprises}, n + next.done, batch + 1, budget);
    // Seldom, one of the drags counted as done was lost after all (level 921): then the whole batch is open to doubt.
    if (budget.loose)
      for (const end of played(node, [...drags.slice(n, n + next.done), ...rest], next.got, batch, budget))
        yield* replay(end, {drags, surprises}, n + next.done, batch + 1, budget);
    if (next.at !== undefined) return;
  } else if (next && next.at === n) return;
  if (n === drags.length) {
    if (!node.g.left) yield node;
    return;
  }
  for (const x of dragged(node, drags[n])) yield* replay(x, {drags, surprises}, n + 1, batch, budget);
}

function solve(board, way) {
  // First trusting the count of the drags that went as planned.
  return solveAs(board, way, false) ?? (way.surprises.length ? solveAs(board, way, true) : null);
}

function solveAs(board, way, loose) {
  const budget = {left: LIMIT, loose},
    things = unseen(board);
  // Only of the first cat in a box can the reader tell what it holds. So the rest can be with any of the others.
  for (let choices = []; choices;) {
    const start = structuredClone(board),
      counts = [];
    for (const [at, thing] of things.entries()) {
      const free = start.boxes.flatMap(b => b.queue.slice(1)).filter(q => !q.key && !q.cut);
      if (!free.length) return null;
      counts[at] = free.length;
      Object.assign(free[choices[at] ?? 0], thing);
    }
    budget.failed = new Set();
    for (const b of start.boxes) b.all = [...b.queue]; // the same cats, which stay here when they jump
    for (const {g, done} of replay({g: new Game(start), done: []}, way, 0, 0, budget)) {
      const queues = g.b.boxes.map(b => b.all),
        known = structuredClone(board);
      known.boxes.forEach((b, i) => b.queue.forEach((c, j) => Object.assign(c, queues[i][j], {not: undefined})));
      // While a colour was unknown, the cat may have stayed in its box although a hole was open to it. So the play has
      // to work once more with all colours known.
      const again = new Game(known);
      if (done.every(({h, d}) => again.drag(h, d)) && !again.left) return {solution: done, queues};
    }
    choices = after(choices, counts);
  }
  return null;
}

// The hidden cats on the floor have no letter in any reading. Their colours are proven only if the drags that were
// really played clear the board with one way of giving them colours, and with no other. A plan proves nothing.
const TRIES = 20000; // ways to colour them, at most
function solveVeiled(board, way) {
  const at = board.cats.flatMap((q, i) => (q.k ? [] : [i]));
  if (!at.length) return solve(board, way);
  if (way.planned) return null;
  const places = {};
  for (const h of board.holes.flatMap(h => [h, ...(h.under?.holes ?? [])])) {
    if (h.sand) continue;
    places[h.k] = (places[h.k] ?? 0) + (h.need ?? h.cells.length);
    for (const l of h.layers ?? []) places[l.k] = (places[l.k] ?? 0) + (l.need ?? h.cells.length);
  }
  const known = [...board.cats, ...board.boxes.flatMap(b => b.queue), ...board.holes.flatMap(h => [...(h.under?.cats ?? []), ...(h.bowl ? [h.bowl] : [])])];
  for (const q of known) if (q.k) places[q.k] = (places[q.k] ?? 0) - 1;
  let tries = 0,
    found = null,
    second = false;
  const start = structuredClone(board);
  const colour = n => {
    if (second || tries > TRIES) return;
    if (n === at.length) {
      tries++;
      const best = solve(structuredClone(start), way);
      if (!best) return;
      if (found) second = true;
      else found = {...best, veiled: at.map(i => start.cats[i].k)};
      return;
    }
    for (const k of Object.keys(places))
      if (places[k] > 0) {
        places[k]--;
        start.cats[at[n]].k = k;
        colour(n + 1);
        places[k]++;
      }
  };
  colour(0);
  if (second || tries > TRIES) {
    console.error(second ? 'hidden cats: the play fits more than one way of colouring them' : 'hidden cats: too many ways to colour them');
    return null;
  }
  if (found) at.forEach((i, n) => (board.cats[i].k = found.veiled[n]));
  return found;
}

const out = {},
  trace = process.argv.includes('--trace'); // tells of which surprise each drag was a part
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
    if ((best = solveVeiled(board, w))) {
      guess = w.planned && hidden;
      break;
    }
  if (best)
    board.boxes.forEach((b, i) =>
      b.queue.forEach((c, j) => {
        const known = !!c.k;
        Object.assign(c, best.queues[i][j], {not: undefined});
        if (guess && !known) c.guess = true;
      }),
    );
  out[level] = {
    board,
    ...(best
      ? {
          solution: best.solution.map(({h, d, p, batch}) => ({h, d, p, ...(trace && {batch})})),
          ...(guess ? {guess} : {}),
        }
      : {}),
  };
}
console.log(JSON.stringify(out));
