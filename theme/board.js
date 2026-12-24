// The board: rules, drawing and playing. Used by the pages, and by tools/solve.mjs and build.py through node.
// A board is plain data:
// {w, h, walls:[[r,c]], cats:[{r,c,k,key,cut,angry}], holes:[{r,c,cells:[[r,c]],k,need,layers:[{k,need}],axis:'v'|'h',lock:{key,n},ice,sand,hands,rope:{key,n},gates:[[r,c,'up|down|left|right']]}],
//  boxes:[{r,c,dir:'up|down|left|right',tower,queue:[{k,key}],known}], ties:[[a,b]]}
// hands: a scratcher, a block that breaks when that many cats with key 'hand' are taken.
// rope: a block that is gone once n cats with scissors of its colour, `cut`, are taken.
// gates: fenced edges of a hole's cells. No cat falls in over them.
// k is a colour letter, with * for stars: w k n b r p u g y o.

export const NAMES = {w: 'white', k: 'black', n: 'dark blue', b: 'light blue', r: 'red', p: 'pink', u: 'purple', g: 'green', y: 'yellow', o: 'orange'};
// fur, outline, light fur, markings, inside of a hole (top, bottom)
const INK = {
  w: ['#ffffff', '#5b7681', '#ffffff', '#c6dce3', '#92a9b1', '#3c4a4f'], k: ['#40514a', '#1a2420', '#f1f6f4', '#2b3933', '#47584f', '#131a17'],
  n: ['#5257bd', '#20225c', '#6f74d6', '#3a3e98', '#3b3f94', '#14163c'], b: ['#54a9e8', '#0e4675', '#dbf0fc', '#2b7dbd', '#1f69a5', '#07294a'],
  r: ['#ff7b82', '#821722', '#ffe3dc', '#e04f5b', '#a3202c', '#3a070c'], p: ['#ffa3db', '#8c1859', '#ffc4e8', '#ff6fc0', '#a92068', '#430a28'],
  u: ['#cb90ff', '#561a80', '#dcb4ff', '#64278c', '#7a33a8', '#2c0c44'], g: ['#b9e926', '#3f6900', '#f5ffd2', '#8fc20a', '#5c9410', '#1f3806'],
  y: ['#ffdb62', '#8f5c00', '#fff5cb', '#f0b429', '#c98604', '#583600'], o: ['#f8a540', '#6d3511', '#fff0d2', '#8f4f20', '#b65a17', '#3f1c06'],
};
const C = 100, CARDINAL = {up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1]};
const colour = k => INK[k[0]];
const fenced = (h, y, x, side) => h.gates?.some(g => g[0] === y && g[1] === x && g[2] === side);

// ---------- rules ----------
export class Game {
  constructor(board) {
    this.b = structuredClone(board);
    this.b.walls ??= []; this.b.boxes ??= []; this.b.ties ??= []; this.b.cats ??= [];
    this.b.holes.forEach(h => { h.layers ??= []; if (h.hands || h.rope) h.sand = true; h.need ??= h.sand ? 0 : h.cells.length; });
    this.wall = new Set(this.b.walls.map(([r, c]) => r + ',' + c));
    this.b.boxes.filter(b => b.tower).forEach(b => this.wall.add(b.r + ',' + b.c));
  }
  floor(r, c) { return r >= 0 && c >= 0 && r < this.b.h && c < this.b.w && !this.wall.has(r + ',' + c); }
  holeAt(r, c) { return this.b.holes.findIndex(h => !h.gone && h.cells.some(q => q[0] + h.r === r && q[1] + h.c === c)); }
  catAt(r, c) { return this.b.cats.find(q => !q.gone && q.r === r && q.c === c); }
  group(i) {
    const g = new Set([i]);
    for (let n = 0; n !== g.size;) { n = g.size; for (const [a, b] of this.b.ties) if (g.has(a) || g.has(b)) { g.add(a); g.add(b); } }
    return [...g].filter(j => !this.b.holes[j].gone);
  }
  stuck(i) { const h = this.b.holes[i]; return h.gone || h.lock?.n > 0 || h.ice > 0 || h.hands > 0 || h.rope?.n > 0; }
  // Moves the hole (and what is sewn to it) one cell. False if something is in the way.
  step(i, dr, dc) {
    const g = this.group(i), eat = [], ahead = Object.keys(CARDINAL).find(d => CARDINAL[d][0] === dr && CARDINAL[d][1] === dc);
    for (const j of g) {
      const h = this.b.holes[j];
      if (this.stuck(j) || (h.axis === 'v' && dc) || (h.axis === 'h' && dr)) return false;
      let n = 0;
      for (const [y, x] of h.cells) {
        const r = h.r + y + dr, c = h.c + x + dc;
        if (!this.floor(r, c)) return false;
        const o = this.holeAt(r, c);
        if (o >= 0 && !g.includes(o)) return false;
        const cat = this.catAt(r, c);
        if (!cat) continue;
        if (h.sand || cat.k !== h.k || ++n > h.need || fenced(h, y, x, ahead)) return false;
        eat.push([j, cat]);
      }
    }
    for (const j of g) { this.b.holes[j].r += dr; this.b.holes[j].c += dc; }
    for (const [j, cat] of eat) { cat.gone = true; cat.by = j; this.took(j, cat); }
    return true;
  }
  took(j, cat) {
    const h = this.b.holes[j];
    if (cat.key) for (const o of this.b.holes) if (o.lock?.key === cat.key && o.lock.n > 0) o.lock.n--;
    if (cat.cut) for (const o of this.b.holes) if (o.rope?.key === cat.cut && o.rope.n > 0 && !--o.rope.n) o.gone = true;
    if (cat.key === 'hand') for (const o of this.b.holes) if (o.hands > 0 && !--o.hands) o.gone = true;
    h.need--;
    if (h.need > 0) return false;
    const next = h.layers.shift();
    if (next) { h.k = next.k; h.need = next.need ?? h.cells.length; return true; }
    this.close(j);
    return true;
  }
  close(j) {
    this.b.holes[j].gone = true;
    this.b.ties = this.b.ties.filter(t => !t.includes(j));
    for (const o of this.b.holes) if (o.ice > 0) o.ice--;
  }
  // Cats in boxes and on towers jump into a hole that has come to rest beside them. pick(box, hole) settles a hidden colour.
  serve(moved, pick) {
    let fresh = new Set(moved), again = true;
    while (again) {
      again = false;
      for (const b of this.b.boxes) while (b.queue.length) {
        const doors = b.tower ? Object.values(CARDINAL).map(d => [b.r + d[0], b.c + d[1]]) : [[b.r, b.c]];
        // The side on which the cats come in: a box's own, and for a tower the one that faces it.
        const from = d => b.tower ? Object.keys(CARDINAL).find(k => CARDINAL[k][0] === b.r - d[0] && CARDINAL[k][1] === b.c - d[1]) : b.dir;
        const open = d => { const j = this.holeAt(...d), h = this.b.holes[j]; return h && !fenced(h, d[0] - h.r, d[1] - h.c, from(d)) ? j : -1; };
        const near = [...new Set(doors.map(open))].filter(j => j >= 0 && !this.stuck(j) && !this.b.holes[j].sand && this.b.holes[j].need > 0 && (b.tower || fresh.has(j)))
          .sort((x, y) => moved.includes(y) - moved.includes(x));
        const front = b.queue[0];
        if (!front.k && pick) front.k = pick(b, near) ?? '';
        const j = near.find(j => this.b.holes[j].k === front.k);
        if (j === undefined) break;
        b.queue.shift(); again = true;
        if (this.took(j, front)) fresh.delete(j);
      }
    }
  }
  drag(i, steps, pick) {
    const g = this.group(i);
    for (const [r, c] of steps) if (this.b.holes[i].gone || !this.step(i, r, c)) return false;
    this.serve(g, pick);
    return true;
  }
  get left() { return this.b.cats.filter(c => !c.gone).length + this.b.boxes.reduce((n, b) => n + b.queue.length, 0); }
  // The three boosters that change the board.
  balloon(r, c) {
    const cat = this.catAt(r, c); if (!cat) return false;
    cat.gone = true;
    const j = this.b.holes.findIndex(h => !h.gone && !h.sand && h.k === cat.k); if (j >= 0) this.took(j, cat);
    return true;
  }
  churu(r, c) {
    const j = this.holeAt(r, c), h = this.b.holes[j]; if (!h || h.sand) return false;
    for (const cat of this.b.cats) if (!cat.gone && cat.k === h.k && h.need > 0) { cat.gone = true; cat.by = j; h.need--; }
    this.close(j);
    return true;
  }
  rocket(r, c) {
    const j = this.holeAt(r, c), h = this.b.holes[j]; if (!h || h.sand) return false;
    h.cells = h.cells.filter(q => q[0] + h.r !== r || q[1] + h.c !== c);
    const cat = this.b.cats.find(q => !q.gone && q.k === h.k); if (cat) { cat.gone = true; this.took(j, cat); }
    return true;
  }
}

// ---------- drawing ----------
// Rounded outline round a set of cells, moved outwards by `out`.
function outline(cells, out, radius) {
  const has = new Set(cells.map(q => q[0] + ',' + q[1])), next = new Map();
  const add = (a, b) => { const k = a + ''; next.has(k) ? next.get(k).push(b) : next.set(k, [b]); };
  for (const [r, c] of cells) {
    if (!has.has(r - 1 + ',' + c)) add([c, r], [c + 1, r]);
    if (!has.has(r + ',' + (c + 1))) add([c + 1, r], [c + 1, r + 1]);
    if (!has.has(r + 1 + ',' + c)) add([c + 1, r + 1], [c, r + 1]);
    if (!has.has(r + ',' + (c - 1))) add([c, r + 1], [c, r]);
  }
  let d = '';
  while (next.size) {
    const start = [...next.keys()][0].split(',').map(Number), loop = [start];
    let at = start, dir = null;
    do {
      const k = at + '', outs = next.get(k);
      // Where two cells touch by a corner, turn right to stay on the same cell.
      let n = 0; if (outs.length > 1 && dir) n = Math.max(0, outs.findIndex(o => (o[0] - at[0]) === -dir[1] && (o[1] - at[1]) === dir[0]));
      const to = outs.splice(n, 1)[0]; if (!outs.length) next.delete(k);
      dir = [to[0] - at[0], to[1] - at[1]]; at = to; loop.push(at);
    } while (at + '' !== start + '');
    loop.pop();
    const n = loop.length, corners = [];
    for (let i = 0; i < n; i++) {
      const p = loop[(i + n - 1) % n], q = loop[i], s = loop[(i + 1) % n], a = [q[0] - p[0], q[1] - p[1]], b = [s[0] - q[0], s[1] - q[1]];
      if (a[0] === b[0] && a[1] === b[1]) continue;
      corners.push({x: q[0] * C + (a[1] + b[1]) * out, y: q[1] * C - (a[0] + b[0]) * out, a, b});
    }
    corners.forEach((q, i) => {
      const f = v => +v.toFixed(1);
      d += `${i ? 'L' : 'M'}${f(q.x - q.a[0] * radius)} ${f(q.y - q.a[1] * radius)}Q${f(q.x)} ${f(q.y)} ${f(q.x + q.b[0] * radius)} ${f(q.y + q.b[1] * radius)}`;
    });
    d += 'Z';
  }
  return d;
}
const number = (x, y, n, size = 30, edge = '#2f5a10') => `<text x="${x}" y="${y}" font-size="${size}" class="num" stroke="${edge}">${n}</text>`;
const STAR = (x, y, s) => `<path d="M0-10 3-3.5 10-3 4.600 1.700 6.300 9 0 5 -6.300 9 -4.600 1.700 -10-3 -3-3.500Z" transform="translate(${x} ${y}) scale(${s}) rotate(12)" fill="#8ff4ff" stroke="#17a8c9" stroke-width="1.600" stroke-linejoin="round"/>`;
const keyShape = (x, y, k, s = 1) => { const [f, o] = colour(k === 'w' ? 'w' : k); return `<g transform="translate(${x} ${y}) rotate(-35) scale(${s})" fill="${k === 'w' ? '#dfeaf0' : f}" stroke="${o}" stroke-width="4" stroke-linejoin="round"><path d="M-6-5H26V5H22V13H15V5H9V11H3V5H-6Z"/><circle cx="-14" cy="0" r="12"/><circle cx="-14" cy="0" r="3.500" fill="#fff"/></g>`; };

export function cat(k, o = {}) {
  const [fur, line, light, mark] = colour(k), c = k[0];
  const eye = {w: '#1c50c8', n: '#ffe27a', u: '#9ff0ff'}[c] ?? '#2a1a1a';
  const clip = 'M20 93C11 72 12 48 19 34L18 9Q19 6 23 8L39 21Q50 18 61 21L77 8Q81 6 82 9L81 34C88 48 89 72 80 93Q50 100 20 93Z';
  const marks = {
    w: `<path d="M20 93C14 84 13 76 14 70Q50 86 86 70 87 82 80 93 50 100 20 93Z" fill="${mark}"/>`,
    k: `<path d="M50 44C62 52 66 66 58 82Q50 90 42 82C34 66 38 52 50 44Z" fill="${light}"/>`,
    n: `<path d="M20 93C14 84 13 76 14 70Q50 86 86 70 87 82 80 93 50 100 20 93Z" fill="${mark}"/>`,
    b: `<path d="M50 52C61 58 62 74 50 84 38 74 39 58 50 52Z" fill="${light}"/><path d="M50 20v12M40 21l2 9M60 21l-2 9M14 60l11 2M13 70l11 0M86 60l-11 2M87 70l-11 0" stroke="${mark}" stroke-width="5" stroke-linecap="round"/>`,
    r: `<path d="M50 85C30 72 32 56 42 56 48 56 50 61 50 61S52 56 58 56C68 56 70 72 50 85Z" fill="${light}"/>`,
    p: `<path d="M56 19 77 8 82 9 81 34C70 40 58 34 56 19ZM12 66C26 62 36 76 32 97L20 93C14 84 12 74 12 66Z" fill="${mark}"/>`,
    u: `<ellipse cx="50" cy="42" rx="27" ry="17" fill="${mark}"/>`,
    g: `<path d="M50 88 34 74 39 72 32 62 41 61 40 54 50 57 60 54 59 61 68 62 61 72 66 74Z" fill="${light}"/>`,
    y: `<ellipse cx="50" cy="74" rx="21" ry="17" fill="${light}"/><path d="M50 20v11M41 21l1 8M59 21l-1 8M15 58l9 2M85 58l-9 2" stroke="${mark}" stroke-width="5" stroke-linecap="round"/>`,
    o: `<ellipse cx="50" cy="75" rx="24" ry="19" fill="${light}"/><path d="M54 19 77 8 82 9 81 34C70 40 56 34 54 19ZM12 62C24 60 28 72 24 84L18 88C13 78 12 70 12 62Z" fill="${mark}"/>`,
  }[c];
  const face = c === 'u' ? '#f3e2ff' : c === 'k' ? '#f1f6f4' : line;
  return `<g class="cat"><path d="${clip}" fill="${fur}"/><path d="M24 14 35 23 24 30ZM76 14 65 23 76 30Z" fill="#ffd3cd"/>${marks}
<path d="${clip}" fill="none" stroke="${line}" stroke-width="4.500" stroke-linejoin="round"/><path d="M50 96V88M41 95Q41 87 50 88 59 87 59 95" fill="none" stroke="${line}" stroke-width="3.500" stroke-linecap="round"/>
<circle cx="37" cy="40" r="4.200" fill="${c === 'k' ? '#b8f04a' : eye}"/><circle cx="63" cy="40" r="4.200" fill="${c === 'k' ? '#b8f04a' : eye}"/><path d="M43 45Q46.500 50 50 45 53.500 50 57 45" fill="none" stroke="${face}" stroke-width="3" stroke-linecap="round"/>
${k[1] ? STAR(78, 17, 1.7) : ''}${o.cut ? scissors(o.cut) : ''}${o.key === 'hand' ? HAND : o.key ? keyShape(48, 72, o.key) : ''}${o.angry ? `<path d="M50-12C62 0 54 6 62 8 70 6 68 0 68 0 80 14 74 28 62 27H38C24 26 24 10 36 2 36 10 42 10 44 6 47 0 45-4 50-12Z" fill="#ff8a1f" stroke="#c93a00" stroke-width="3"/><path d="M50 4C56 11 58 24 50 25 42 25 42 14 50 4Z" fill="#ffe04a"/>${number(50, 78, o.angry, 40, '#7a2a2c')}` : ''}</g>`;
}
const scissors = k => { const [f, o] = colour(k), ring = k === 'w' ? '#c6dce3' : f; return `<g transform="translate(20 34)" stroke="${o}" stroke-width="4" stroke-linejoin="round"><path d="M-22-24Q-14-32-9-24L8 6-2 12ZM14-34Q24-34 21-24L8 10-3 4Z" fill="#959595"/><g fill="none"><circle cx="-8" cy="25" r="10" stroke-width="13"/><circle cx="23" cy="19" r="10" stroke-width="13"/><g stroke="${ring}" stroke-width="6"><circle cx="-8" cy="25" r="10"/><circle cx="23" cy="19" r="10"/></g></g></g>`; };
// The rope over its striped floor: from one end of its cells to the other, as many times as it has strands.
function rope(h, id) {
  const [f, o] = colour(h.rope.key), key = q => q + '', left = new Map(h.cells.map(q => [key(q), q]));
  const beside = q => Object.values(CARDINAL).map(d => left.get(key([q[0] + d[0], q[1] + d[1]]))).filter(Boolean);
  const way = [h.cells.find(q => beside(q).length < 2) ?? h.cells[0]];
  for (let q = way[0]; q;) { left.delete(key(q)); q = beside(q)[0]; if (q) way.push(q); }
  const stripes = `<pattern id="r${id}" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><path d="M0 0H34V34H0Z" fill="#f7cd6e"/><path d="M0 0H15V34H0Z" fill="#a3896e"/></pattern>`;
  const strands = Array.from({length: h.rope.n}, (_, i) => (i - (h.rope.n - 1) / 2) * 24).map(at => {
    const p = way.map(([r, c]) => [c * C + 50 + at, r * C + 50 + at]), d = 'M' + p.map(q => q.join(' ')).join('L'), ends = [p[0], p.at(-1)];
    return `<g fill="none" stroke-linejoin="round"><path d="${d}" stroke="${o}" stroke-width="14"/><path d="${d}" stroke="${f}" stroke-width="7"/></g>` + ends.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="${f}" stroke="${o}" stroke-width="4"/>`).join('');
  }).join('');
  return `<defs>${stripes}</defs>${h.cells.map(([r, c]) => `<rect x="${c * C + 4}" y="${r * C + 4}" width="92" height="92" rx="9" fill="url(#r${id})"/>`).join('')}${strands}`;
}
const HAND = '<g transform="translate(20 70) rotate(-18)" stroke="#4d3826" stroke-width="4" stroke-linejoin="round"><path d="M-10-6H10L12 28H-12Z" fill="#fff8ea"/><path d="M-17-18Q-18-34-8-32 0-42 8-32 18-34 17-18 16-4 0-4-16-4-17-18Z" fill="#8a6a4c"/><circle cy="-15" r="5.500" fill="#ffb3b8" stroke="none"/><path d="M-9-25h.1M0-28h.1M9-25h.1" stroke="#ffb3b8" stroke-width="6" stroke-linecap="round"/></g>';
const SAND = '<circle cx="26" cy="30" r="3" fill="#d6a"/><circle cx="70" cy="62" r="3" fill="#6cd"/><circle cx="58" cy="24" r="2.500" fill="#b99a6b"/><circle cx="34" cy="74" r="2.500" fill="#b99a6b"/>';
// A fence along one side of a cell, seen from the front above and below and from its end left and right.
const FENCE = ([r, c, side]) => {
  const [x, y] = [c * C, r * C], bar = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.500"/>`;
  const wood = side === 'up' || side === 'down'
    ? (t => bar(x + 3, t + 8, 94, 6) + bar(x + 3, t + 19, 94, 6) + [3, 24.5, 46, 67.5, 86].map(o => bar(x + o, t, 11, 30)).join(''))(side === 'up' ? y - 12 : y + 68)
    : (l => [2, 35, 68].map(o => bar(l, y + o, 11, 31)).join(''))(side === 'left' ? x + 1 : x + 88);
  return `<g fill="#fd8121" stroke="#811b06" stroke-width="3">${wood}</g>`;
};
export function hole(h, id = 'x') {
  const cells = h.cells, [r1, c1] = [...cells].sort((a, b) => b[0] - a[0] || b[1] - a[1])[0];
  const mid = v => { const s = cells.map(q => q[v]); return (Math.min(...s) + Math.max(...s) + 1) * C / 2; };
  // A lock or the number on the ice stands in the middle, or on the cell nearest to it if the middle is not on the hole.
  const inside = (y, x) => [[-1, -1], [-1, 1], [1, -1], [1, 1]].every(([a, b]) => cells.some(q => q[0] === Math.floor((y + a * 9) / C) && q[1] === Math.floor((x + b * 9) / C)));
  const near = [...cells].sort((a, b) => Math.hypot(a[0] * C + 50 - mid(0), a[1] * C + 50 - mid(1)) - Math.hypot(b[0] * C + 50 - mid(0), b[1] * C + 50 - mid(1)))[0];
  const [ny, nx] = inside(mid(0), mid(1)) ? [mid(0), mid(1)] : [near[0] * C + 50, near[1] * C + 50];
  const bone = () => {
    const v = h.axis === 'v', line = v ? cells.filter(q => q[1] === near[1]) : cells.filter(q => q[0] === near[0]), s = line.map(q => q[v ? 0 : 1]), a = Math.min(...s) * C, n = (Math.max(...s) + 1) * C - a;
    const len = Math.max(76, n - 46), ribs = Array.from({length: Math.max(1, Math.round(len / 26) - 2)}, (_, i, k = Math.max(1, Math.round(len / 26) - 2)) => `M-9 ${-len / 2 + 26 + (i + .5) * (len - 52) / k}h18`).join('');
    return `<g transform="translate(${v ? near[1] * C + 50 : a + n / 2} ${v ? a + n / 2 : near[0] * C + 50}) rotate(${v ? 0 : 90})" stroke-linejoin="round" stroke-linecap="round"><path d="M0 ${-len / 2 + 14}V${len / 2 - 14}${ribs}" stroke="#5a4a44" stroke-width="13" fill="none"/><path d="M0 ${-len / 2}l15 20H-15ZM0 ${len / 2}l15-20H-15Z" fill="#fff8ea" stroke="#5a4a44" stroke-width="4"/><path d="M0 ${-len / 2 + 14}V${len / 2 - 14}${ribs}" stroke="#fff8ea" stroke-width="6.500" fill="none"/></g>`;
  };
  if (h.rope) return rope(h, id);
  if (h.hands) return `<path d="${outline(cells, -5, 13)}" fill="#a58d70" stroke="#4d3826" stroke-width="5"/><path d="${outline(cells, -14, 8)}" fill="none" stroke="#6d553e" stroke-width="4"/>${cells.map(([r, c]) => `<path transform="translate(${c * C} ${r * C})" d="M22 32Q36 20 50 32T78 32M22 52Q36 40 50 52T78 52M22 72Q36 60 50 72T78 72" fill="none" stroke="#7d6449" stroke-width="5" stroke-linecap="round"/>`).join('')}${number(nx, ny + 17, h.hands, 50, '#4d3826')}`;
  if (h.sand) return `<path d="${outline(cells, -5, 13)}" fill="#e9dfc9" stroke="#6b5540" stroke-width="4"/><path d="${outline(cells, -13, 8)}" fill="none" stroke="#fffaf0" stroke-width="5"/>${cells.map(([r, c]) => `<g transform="translate(${c * C} ${r * C})">${SAND}</g>`).join('')}${h.axis ? bone() : ''}`;
  if (h.ice > 0) return `<path d="${outline(cells, -5, 14)}" fill="#6fe9f7" stroke="#007697" stroke-width="5"/><path d="${outline(cells, -13, 9)}" fill="none" stroke="#c9fbff" stroke-width="5"/>${cells.map(([r, c]) => `<path transform="translate(${c * C} ${r * C})" d="M20 24 58 18 44 52ZM62 50 82 34 78 80ZM24 80 48 62 56 84Z" fill="#fff" opacity=".55"/>`).join('')}${number(nx, ny + 15, h.ice, 46)}`;
  const [fur, line, , , top, deep] = colour(h.k), rim = h.layers[0] && colour(h.layers[0].k), inset = rim ? 13 : 6;
  const grad = `<linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".75" stop-color="${deep}"/></linearGradient>`;
  const [by, bx] = [(r1 + 1) * C - inset - 21 - (h.gates?.some(g => g[2] === 'down') ? 34 : 0), (c1 + 1) * C - inset - 21];
  let s = `<defs>${grad}</defs>` + (rim ? `<path d="${outline(cells, -4, 15)}" fill="${rim[0]}" stroke="${rim[1]}" stroke-width="4"/>` : '') +
    `<path d="${outline(cells, -inset, 13)}" fill="url(#g${id})" stroke="${line}" stroke-width="9"/><path d="${outline(cells, -inset, 13)}" fill="none" stroke="${h.k[0] === 'k' ? '#5d7168' : fur}" stroke-width="5"/>`;
  if (h.k[1]) s += cells.map(([r, c], i) => STAR(c * C + 34 + i * 17 % 30, r * C + 30 + i * 29 % 34, .9) + STAR(c * C + 66 - i * 13 % 26, r * C + 62 - i * 11 % 20, .6)).join('');
  if (h.axis) s += bone();
  if (h.gates) s += h.gates.map(FENCE).join('');
  if (h.need > 0) s += `<rect x="${bx - 20}" y="${by - 20}" width="40" height="40" rx="10" fill="${fur}" stroke="${line}" stroke-width="3"/>` + number(bx, by + 11, h.need);
  if (h.lock?.n > 0) {
    const [f, o] = colour(h.lock.key), metal = h.lock.key === 'w' ? '#dfeaf0' : f, span = (v, at) => { const q = cells.filter(q => Math.abs(q[v] * C + 50 - at) <= 50).map(q => q[1 - v]); return [Math.min(...q) * C + 12, (Math.max(...q) + 1) * C - 12]; },
      across = span(0, ny), upright = span(1, nx), wide = across[1] - across[0] >= upright[1] - upright[0],
      bars = [-13, 13].map(o => (wide ? `M${across[0]} ${ny + o}H${across[1]}` : `M${nx + o} ${upright[0]}V${upright[1]}`)).join('') + (across[1] - across[0] === upright[1] - upright[0] ? [-13, 13].map(o => `M${nx + o} ${upright[0]}V${upright[1]}`).join('') : '');
    s += `<path d="${bars}" stroke="${o}" stroke-width="11"/><path d="${bars}" stroke="${metal}" stroke-width="6"/><g transform="translate(${nx} ${ny})"><path d="M-15-8V-22A15 15 0 0 1 15-22V-8" fill="none" stroke="${o}" stroke-width="13"/><path d="M-15-8V-22A15 15 0 0 1 15-22V-8" fill="none" stroke="${metal}" stroke-width="7"/><rect x="-25" y="-10" width="50" height="42" rx="9" fill="${metal}" stroke="${o}" stroke-width="4"/>${number(0, 23, h.lock.n, 32)}</g>`;
  }
  return s;
}
export function box(b) {
  const front = b.queue[0], second = b.queue[1], n = b.queue.length;
  if (b.tower) return `<rect x="10" y="30" width="80" height="62" rx="16" fill="#d5bd9b" stroke="#7d654d" stroke-width="4"/><rect x="22" y="40" width="56" height="44" rx="12" fill="#ffc7c7" stroke="#d98a8f" stroke-width="3"/><g fill="#fff3cb"><ellipse cx="50" cy="66" rx="10" ry="8"/><circle cx="37" cy="57" r="4.500"/><circle cx="46" cy="51" r="4.500"/><circle cx="55" cy="51" r="4.500"/><circle cx="63" cy="57" r="4.500"/></g>${n ? `<g transform="translate(9 -14) scale(.82)">${front.k ? cat(front.k, front) : HIDDEN}</g>${number(50, 98, n, 40)}` : ''}`;
  const yarn = second && (colour(second.k || 'w'));
  return `<path d="M14 26H86V90H14Z" fill="#8b691b" stroke="#5d430c" stroke-width="4"/>${second ? `<g transform="translate(14 -4) scale(.72)">${second.k ? cat(second.k, second) : HIDDEN}</g>` : ''}${front ? `<g transform="translate(9 12) scale(.82)">${front.k ? cat(front.k, front) : HIDDEN}</g>` : ''}
<path d="M14 26 0 38V84L14 90ZM86 26 100 38V84L86 90Z" fill="#e1af46" stroke="#5d430c" stroke-width="4" stroke-linejoin="round"/><path d="M12 74H88V96H12Z" fill="#e1af46" stroke="#5d430c" stroke-width="4" stroke-linejoin="round"/>
${second ? `<path d="M2 102Q-14 116-22 104" fill="none" stroke="${yarn[1]}" stroke-width="4" stroke-linecap="round"/><circle cx="12" cy="88" r="23" fill="${yarn[0]}" stroke="${yarn[1]}" stroke-width="4"/><path d="M-4 80Q12 70 27 80M-6 92Q12 80 31 92" fill="none" stroke="${yarn[1]}" stroke-width="2.500" opacity=".5"/>${number(12, 99, n, 32)}` : ''}`;
}
const HIDDEN = '<path d="M20 93C11 72 12 48 19 34L18 9 39 21Q50 18 61 21L82 9 81 34C88 48 89 72 80 93Q50 100 20 93Z" fill="#b9a68f" stroke="#6b5540" stroke-width="4.500" stroke-linejoin="round"/><text x="50" y="72" font-size="46" class="num" stroke="#6b5540">?</text>';

// Everything on the board that can move or change: [key, svg, x, y]
export function items(game, id) {
  const b = game.b, out = [];
  b.holes.forEach((h, i) => { if (!h.gone) out.push(['h' + i, hole(h, id + i), h.c * C, h.r * C]); });
  b.ties.forEach(([p, q], i) => {
    const [a, z] = [b.holes[p], b.holes[q]]; let s = '';
    for (const [r, c] of a.cells) for (const [y, x] of Object.values(CARDINAL)) if (z.cells.some(o => o[0] + z.r === r + a.r + y && o[1] + z.c === c + a.c + x))
      s += `<g transform="translate(${(c + .5 + x / 2) * C} ${(r + .5 + y / 2) * C}) rotate(${y ? 90 : 0})"><path d="M-9-34 9-22M9-34-9-22M-9 22 9 34M9 22-9 34" stroke="#5a2f16" stroke-width="6" stroke-linecap="round"/><path d="M0 0-18-12V12Z" fill="#46d9ff" stroke="#16708f" stroke-width="3" stroke-linejoin="round"/><path d="M0 0 18-12V12Z" fill="#ff7ad0" stroke="#8c1859" stroke-width="3" stroke-linejoin="round"/><circle r="6" fill="#d8f25a" stroke="#5c7a00" stroke-width="3"/></g>`;
    out.push(['t' + p + '_' + q, s, a.c * C, a.r * C]);
  });
  b.cats.forEach((q, i) => { if (!q.gone) out.push(['c' + i, cat(q.k, q), q.c * C, q.r * C]); });
  b.boxes.forEach((q, i) => {
    const d = q.tower ? [0, 0] : CARDINAL[q.dir];
    out.push(['b' + i, box(q), (q.c + d[1] * 1.08) * C, (q.r + d[0] * 1.08) * C]);
  });
  return out;
}
const FRAME = {'': ['#60b2cf', '#2f7f9e', '#4694b2'], 'Hard': ['#9d60cf', '#66329a', '#7c45ad'], 'Super Hard': ['#d1608b', '#962f59', '#ad4570']};
export function backdrop(game, kind = '') {
  const b = game.b, cells = [], [wall, edge, side] = FRAME[kind] ?? FRAME[''], inside = new Set(b.walls.map(q => q + ''));
  for (let r = 0; r < b.h; r++) for (let c = 0; c < b.w; c++) if (!inside.has(r + ',' + c)) cells.push([r, c]);
  const ring = outline(cells, 26, 26);
  return `<path d="${ring}" transform="translate(0 22)" fill="${side}"/><path d="${ring}" fill="${wall}" stroke="${edge}" stroke-width="4" fill-rule="evenodd"/><path d="${outline(cells, 1, 4)}" fill="#fce9df" stroke="${edge}" stroke-width="3"/>` +
    cells.map(([r, c]) => `<rect x="${c * C + 4}" y="${r * C + 4}" width="92" height="92" rx="9" fill="#f3d1b9"/>`).join('');
}
export function view(b) {
  const m = {l: 40, r: 40, t: 40, b: 62};
  for (const q of b.boxes ?? []) if (!q.tower) { if (q.dir === 'left' && q.c === 0) m.l = 146; if (q.dir === 'right' && q.c === b.w - 1) m.r = 122; if (q.dir === 'up' && q.r === 0) m.t = 122; if (q.dir === 'down' && q.r === b.h - 1) m.b = 132; }
  if (b.boxes?.some(q => !q.tower && q.c === 0)) m.l = Math.max(m.l, 60);
  return [-m.l, -m.t, b.w * C + m.l + m.r, b.h * C + m.t + m.b];
}
export function svg(board, {kind = '', id = 'x', label = 'A board', arrow = ''} = {}) {
  const g = new Game(board), v = view(board);
  return `<svg class="board" viewBox="${v.join(' ')}" role="img" aria-label="${label}">${backdrop(g, kind)}${items(g, id).map(([, s, x, y]) => `<g transform="translate(${x} ${y})">${s}</g>`).join('')}${arrow}</svg>`;
}

// ---------- on the page ----------
let count = 0;
export class Player {
  // el gets the board. done(state) is called with 'won', 'lost' or 'moved'.
  constructor(el, board, {kind = '', play = true, label = 'A board to play with', done = () => {}} = {}) {
    Object.assign(this, {el, board, kind, play, done, id: 'p' + count++ + '_', tool: null});
    const v = view(board);
    el.innerHTML = `<svg class="board${play ? ' live' : ''}" viewBox="${v.join(' ')}" role="img" aria-label="${label}" style="--w:${v[2]};--h:${v[3]}"><g></g><g class="arrow"></g></svg>`;
    this.svg = el.firstChild; this.layer = this.svg.children[0]; this.arrowLayer = this.svg.children[1];
    this.svg.insertAdjacentHTML('afterbegin', backdrop(new Game(board), kind));
    this.reset();
    if (play) this.listen();
  }
  reset() { this.show(new Game(this.board)); this.over = false; clearInterval(this.clock); this.clock = null; }
  show(game) { this.game = game; this.nodes ??= new Map(); this.sync(); }
  sync() {
    const seen = new Set();
    for (const [key, html, x, y] of items(this.game, this.id)) {
      seen.add(key);
      let n = this.nodes.get(key);
      if (!n) { const el = document.createElementNS('http://www.w3.org/2000/svg', 'g'); el.dataset.key = key; n = {el}; this.nodes.set(key, n); this.layer.append(el); }
      if (n.html !== html) { n.html = html; n.el.innerHTML = html; }
      n.el.style.transform = `translate(${x}px,${y}px)`;
    }
    for (const [key, n] of this.nodes) if (!seen.has(key)) {
      this.nodes.delete(key); n.el.classList.add('gone'); setTimeout(() => n.el.remove(), 260);
    }
    // Later things lie on top; order only matters when something was added again.
    if (this.order !== [...seen].join()) { this.order = [...seen].join(); for (const k of seen) this.layer.append(this.nodes.get(k).el); }
  }
  cell(e) { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.svg.getScreenCTM().inverse()); return [p.y / C, p.x / C]; }
  tick() {
    if (this.clock || !this.game.b.cats.some(c => c.angry && !c.gone)) return;
    this.clock = setInterval(() => {
      if (this.over || !this.svg.isConnected) return clearInterval(this.clock);
      for (const c of this.game.b.cats) if (c.angry && !c.gone && --c.angry <= 0) { this.over = true; this.done('lost'); }
      this.sync();
    }, 1000);
  }
  after() { this.sync(); if (!this.game.left) { this.over = true; clearInterval(this.clock); this.done('won'); } else this.done('moved'); }
  listen() {
    let held = null;
    this.svg.addEventListener('pointerdown', e => {
      if (this.over) return;
      const [r, c] = this.cell(e).map(Math.floor);
      if (this.tool) { if (this.game[this.tool](r, c)) { this.tool = null; this.after(); this.used?.(); } return; }
      const i = this.game.holeAt(r, c); if (i < 0) return;
      e.preventDefault(); this.svg.setPointerCapture(e.pointerId);
      if (this.game.stuck(i)) { const el = this.nodes.get('h' + i).el; el.classList.remove('no'); el.getBoundingClientRect(); el.classList.add('no'); return; }
      const h = this.game.b.holes[i]; held = {i, group: this.game.group(i), r: r - h.r, c: c - h.c, moved: false};
      this.nodes.get('h' + i).el.classList.add('held');
    });
    this.svg.addEventListener('pointermove', e => {
      if (!held || this.over) return;
      const h = this.game.b.holes[held.i], [r, c] = this.cell(e);
      for (let n = 0; n < 12 && !h.gone; n++) {
        const dy = r - .5 - (h.r + held.r), dx = c - .5 - (h.c + held.c), ways = [];
        if (Math.abs(dy) > .55) ways.push([Math.abs(dy), Math.sign(dy), 0]);
        if (Math.abs(dx) > .55) ways.push([Math.abs(dx), 0, Math.sign(dx)]);
        if (!ways.sort((a, b) => b[0] - a[0]).some(([, y, x]) => this.game.step(held.i, y, x))) break;
        held.moved = true;
      }
      if (held.moved) { this.tick(); this.sync(); }
    });
    const drop = () => {
      if (!held) return;
      this.nodes.get('h' + held.i)?.el.classList.remove('held');
      if (held.moved) { this.game.serve(held.group); this.after(); }
      held = null;
    };
    this.svg.addEventListener('pointerup', drop); this.svg.addEventListener('pointercancel', drop);
  }
  // The way of the hole in one step of a solution.
  arrow(points) {
    if (!points) { this.arrowLayer.innerHTML = ''; return; }
    const d = 'M' + points.map(p => `${p[1] * C} ${p[0] * C}`).join('L');
    this.arrowLayer.innerHTML = `<defs><marker id="${this.id}m" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.200" markerHeight="3.200" orient="auto"><path d="M1 0 10 5 1 10Z" fill="#fff" stroke="#123" stroke-width="1"/></marker></defs><path d="${d}" fill="none" stroke="#12303f" stroke-width="19" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="11" stroke-linejoin="round" stroke-linecap="round" marker-end="url(#${this.id}m)"/><circle cx="${points[0][1] * C}" cy="${points[0][0] * C}" r="15" fill="#fff" stroke="#12303f" stroke-width="5"/>`;
  }
}
