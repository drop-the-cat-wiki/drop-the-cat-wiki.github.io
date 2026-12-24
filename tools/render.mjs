// Draws boards for build.py and checks that every board to play with can really be won.
// Every published solution must clear its board too.
// in: {solved: {level: {board, solution}}, draw: {id: {board, kind, bare, label}}, check: {id: {board, tool}}}   out: {draw: {id: svg}, check: {id: message or ''}}
import {Game, svg, items} from '../theme/board.js';
import {readFileSync} from 'node:fs';
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const key = g => g.b.holes.map(h => h.gone ? '-' : [h.r, h.c, h.need, h.layers.length, h.ice ?? '', h.lock?.n ?? '', h.hands ?? '', h.rope?.n ?? '']).join('|') + '/' + g.b.cats.map(c => +!!c.gone).join('') + '/' + g.b.boxes.map(b => b.queue.length);
const copy = g => { const n = Object.create(Game.prototype); n.b = structuredClone(g.b); n.wall = g.wall; return n; };
// Shortest number of one-cell moves to an empty board, -1 if there is none, null if the search was given up.
function solve(start) {
  let edge = [start], seen = new Set([key(start)]);
  for (let n = 0; edge.length; n++) {
    const next = [];
    for (const g of edge) {
      if (!g.left) return n;
      g.b.holes.forEach((h, i) => { if (!h.gone) for (const d of DIRS) {
        const m = copy(g), group = m.group(i);
        if (!m.step(i, ...d)) continue;
        m.serve(group);
        const k = key(m); if (!seen.has(k)) { seen.add(k); next.push(m); }
      } });
    }
    if (seen.size > 60000) return null;
    edge = next;
  }
  return -1;
}
// A drawing of its own is shown as a picture, and those cannot load others: it carries its cats inside.
const inside = s => s.replace(/href="img\/(cats\/[^"]+)"/g, (_, f) => `href="data:image/webp;base64,${readFileSync(new URL('../images/' + f, import.meta.url)).toString('base64')}"`);
const {draw = {}, check = {}, solved = {}} = JSON.parse(readFileSync(0)), out = {draw: {}, check: {}};
for (const [id, {board, kind, bare, label}] of Object.entries(draw)) {
  if (!bare) { out.draw[id] = svg(board, {kind, id: id.replace(/\W/g, '_'), label}); continue; }
  const g = new Game(board), side = Math.max(board.w, board.h) * 100, up = board.boxes.length ? 26 : board.cats.some(c => c.angry) ? 18 : 4;
  out.draw[id] = inside(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${(board.w * 100 - side) / 2 - up} ${(board.h * 100 - side) / 2 - up} ${side + 2 * up} ${side + 2 * up}"><style>.num{font-family:Fredoka,sans-serif;font-weight:700;fill:#fff;text-anchor:middle;paint-order:stroke;stroke-width:7px;stroke-linejoin:round}</style>${items(g, 'i').map(([, s, x, y]) => `<g transform="translate(${board.boxes.some(b => !b.tower) ? 0 : x} ${y})">${s}</g>`).join('')}</svg>`);
}
for (const [id, {board, tool}] of Object.entries(check)) {
  const g = new Game(board), n = solve(g);
  if (!tool) { out.check[id] = n > 0 ? '' : n === null ? 'too big to check' : 'cannot be won'; continue; }
  let best = -1;
  for (let r = 0; r < board.h; r++) for (let c = 0; c < board.w; c++) { const m = copy(g); if (m[tool](r, c)) { const k = solve(m); if (k >= 0 && (best < 0 || k < best)) best = k; } }
  out.check[id] = n !== -1 ? 'can be won without the booster' : best < 0 ? 'cannot be won with the booster' : '';
}
for (const [n, {board, solution}] of Object.entries(solved)) {
  const g = new Game(board), stuck = solution.findIndex(({h, d}) => !g.drag(h, d));
  if (stuck >= 0 || g.left) out.check[`level ${n}`] = `its solution ${stuck >= 0 ? `is blocked at step ${stuck + 1}` : 'ends'} with ${g.left} cats left`;
}
console.log(JSON.stringify(out));
