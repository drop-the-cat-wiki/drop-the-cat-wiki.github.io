// The board: rules, drawing and playing. Used by the pages, and by tools/solve.mjs and build.py through node.
// A board is plain data:
// {w, h, walls:[[r,c]], cats:[{r,c,k,key,cut,angry}], holes:[{r,c,cells:[[r,c]],k,need,layers:[{k,need}],axis:'v'|'h',lock:{key,n},ice,sand,hands,rope:{key,n},gates:[[r,c,'up|down|left|right']]}],
//  boxes:[{r,c,dir:'up|down|left|right',tower,queue:[{k,key}],known}], ties:[[a,b]]}
// hands: a scratcher, a block that breaks when that many cats with key 'hand' are taken.
// rope: a block that is gone once n cats with scissors of its colour, `cut`, are taken.
// gates: fenced edges of a hole's cells. No cat falls in over them.
// k is a colour letter, with * for stars: w k n b r p u g y o.

export const NAMES = {w: 'white', k: 'black', n: 'dark blue', b: 'light blue', r: 'red', p: 'pink', u: 'purple', g: 'green', y: 'yellow', o: 'orange'};
// Measured in the game: rim of a hole, outline, inside of a hole (top, bottom).
const INK = {
  w: ['#f9fdff', '#577074', '#91b9c3', '#3d4e52'], k: ['#5c6862', '#242f28', '#304b32', '#141f16'], n: ['#5354b7', '#282a60', '#404187', '#1d1e44'],
  b: ['#50a5df', '#0c4278', '#1c5893', '#093058'], r: ['#f76e74', '#80131c', '#9d2832', '#3d070b'], p: ['#ff7ec7', '#771146', '#c1498f', '#5b0d36'],
  u: ['#d589f7', '#50186c', '#8b4bab', '#3c1250'], g: ['#bbeb13', '#2f5813', '#599106', '#25460f'], y: ['#ffe74a', '#8b5608', '#cf8b03', '#623c06'],
  o: ['#f59b3a', '#6a3210', '#af4703', '#481e05'],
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
    this.fell = [];  // cats that went into a hole, for the drawing: {k, j, r, c, from}, with r and c inside the hole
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
    for (const [j, cat] of eat) { cat.gone = true; cat.by = j; this.fell?.push({k: cat.k, j, r: cat.r - this.b.holes[j].r, c: cat.c - this.b.holes[j].c}); this.took(j, cat); }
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
        const door = doors.find(d => this.holeAt(...d) === j), h = this.b.holes[j];
        this.fell?.push({k: front.k, j, r: door[0] - h.r, c: door[1] - h.c, from: CARDINAL[from(door)]});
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
    for (const cat of this.b.cats) if (!cat.gone && cat.k === h.k && h.need > 0) { cat.gone = true; cat.by = j; cat.far = true; h.need--; }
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
// Rounded outline round a set of cells, moved outwards by `out`. `hollow` is the radius of corners that point inwards.
function outline(cells, out, radius, hollow = radius) {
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
      const f = v => +v.toFixed(1), R = q.a[0] * q.b[1] > q.a[1] * q.b[0] ? radius : hollow;
      d += `${i ? 'L' : 'M'}${f(q.x - q.a[0] * R)} ${f(q.y - q.a[1] * R)}Q${f(q.x)} ${f(q.y)} ${f(q.x + q.b[0] * R)} ${f(q.y + q.b[1] * R)}`;
    });
    d += 'Z';
  }
  return d;
}
const number = (x, y, n, size = 44, edge = '#2e6001') => `<text x="${x}" y="${y}" font-size="${size}" class="num" stroke="${edge}">${n}</text>`;
// The cats, their stars and keys are the game's own pictures, cut out by tools/make_sprites.py: one cell and a tenth around it.
const picture = (name, y = 0) => `<image href="img/cats/${name}.webp" x="-10" y="${y - 10}" width="120" height="120"/>`;
const STAR = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s}) translate(-73.500 -13)">${picture('star')}</g>`;
const STARS = (x, y) => STAR(x - 17, y - 26, .85) + STAR(x + 18, y - 23, .5) + STAR(x + 5, y + 10, .78);
const FLAME = '<path d="M8 62C-4 30 12 22 20 6 26 12 27 16 27 20 32 8 44 2 46-20 62-8 66 0 66 12 70 10 72 6 72 0 88 14 100 34 92 62Z" fill="#ff7a2a" opacity=".5"/><path d="M30 34C32 18 44 14 48 0 58 10 68 18 68 34Z" fill="#ffd34a" opacity=".55"/>';
const CROSS = '<g transform="translate(77 27) scale(.8)" fill="none" stroke-linecap="round"><g stroke="#fff" stroke-width="10"><path d="M-5-16V-5H-16M5-16V-5H16M-5 16V5H-16M5 16V5H16"/></g><path d="M-5-16V-5H-16M5-16V-5H16M-5 16V5H-16M5 16V5H16" stroke="#f2394b" stroke-width="5"/></g>';
const held = o => (o.cut ? scissors(o.cut) : '') + (o.key === 'hand' ? HAND : o.key ? picture('key-' + o.key) : '');
export function cat(k, o = {}) {
  return `<g class="cat">${picture(k[0])}${k[1] ? STAR(73.5, 13, 1) : ''}${held(o)}${o.angry ? FLAME + CROSS + number(50, 80, o.angry, 52, '#7a2a2c') : ''}</g>`;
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
    return `<g fill="none" stroke-linejoin="round"><path d="${d}" stroke="${o}" stroke-width="14"/><path d="${d}" stroke="${f}" stroke-width="7"/></g>` + ends.map(([x, y]) => `<path d="M${x - 5} ${y}h10v24h-10Z" fill="${f}" stroke="${o}" stroke-width="4"/><circle cx="${x}" cy="${y}" r="14" fill="${f}" stroke="${o}" stroke-width="4"/>`).join('');
  }).join('');
  return `<defs>${stripes}</defs>${h.cells.map(([r, c]) => `<rect x="${c * C + 4}" y="${r * C + 4}" width="92" height="92" rx="9" fill="url(#r${id})"/>`).join('')}${strands}`;
}
const HAND = '<g transform="translate(20 70) rotate(-18)" stroke="#4d3826" stroke-width="4" stroke-linejoin="round"><path d="M-10-6H10L12 28H-12Z" fill="#fff8ea"/><path d="M-17-18Q-18-34-8-32 0-42 8-32 18-34 17-18 16-4 0-4-16-4-17-18Z" fill="#8a6a4c"/><circle cy="-15" r="5.500" fill="#ffb3b8" stroke="none"/><path d="M-9-25h.1M0-28h.1M9-25h.1" stroke="#ffb3b8" stroke-width="6" stroke-linecap="round"/></g>';
const SAND = '<path d="M12 34Q34 22 56 32T100 28V52Q76 62 50 52T0 58V40Z" fill="#d9c79f" opacity=".5"/><circle cx="26" cy="30" r="3" fill="#f659e8"/><circle cx="70" cy="66" r="3" fill="#7eeaf5"/><circle cx="58" cy="22" r="2.500" fill="#fff"/><circle cx="34" cy="76" r="2.500" fill="#b9a68a"/><circle cx="80" cy="42" r="2" fill="#fff"/>';
const ICE = '<path d="M0 22 46 0 74 40 30 62Z" fill="#fff" opacity=".28"/><path d="M74 40 100 14V74L52 100Z" fill="#00d3ef" opacity=".55"/><path d="M0 70 30 62 52 100H8Z" fill="#fff" opacity=".4"/><path d="M0 22 46 0 74 40 30 62ZM74 40 100 14M30 62 52 100 74 40M0 70 30 62" fill="none" stroke="#fff" stroke-width="1.200" opacity=".6"/>';
// A fence along one side of a cell, seen from the front above and below and from its end left and right.
const FENCE = ([r, c, side]) => {
  const [x, y] = [c * C, r * C], bar = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.500"/>`;
  const wood = side === 'up' || side === 'down'
    ? (t => bar(x + 3, t + 8, 94, 6) + bar(x + 3, t + 19, 94, 6) + [3, 24.5, 46, 67.5, 86].map(o => bar(x + o, t, 11, 30)).join(''))(side === 'up' ? y - 21 : y + 69)
    : (l => [2, 35, 68].map(o => bar(l, y + o, 11, 31)).join(''))(side === 'left' ? x + 1 : x + 88);
  return `<g fill="#fd8121" stroke="#811b06" stroke-width="3">${wood}</g>`;
};
export function hole(h, id = 'x') {
  const cells = h.cells, corner = up => [...cells].sort((a, b) => (up ? a[0] - b[0] : b[0] - a[0]) + b[1] - a[1] || b[1] - a[1])[0];
  // The number stands on the cell furthest down and right, or up and right if a fence is in the way.
  const low = corner(false), under = h.gates?.some(g => g[0] === low[0] && g[1] === low[1] && (g[2] === 'down' || g[2] === 'right')), [r1, c1] = corner(under);
  const mid = v => { const s = cells.map(q => q[v]); return (Math.min(...s) + Math.max(...s) + 1) * C / 2; };
  // A lock, the number on the ice and the stars stand in the middle of a rectangle, or of the longest straight line of any other shape.
  const lines = v => [...new Set(cells.map(q => q[v]))].flatMap(at => cells.filter(q => q[v] === at).map(q => q[1 - v]).sort((a, b) => a - b).reduce((l, p) => { const o = l.at(-1); o && o.to === p ? o.to++ : l.push({at, from: p, to: p + 1}); return l; }, [])).sort((a, b) => b.to - b.from - a.to + a.from);
  const [row] = lines(0), [column] = lines(1), middle = l => (l.from + l.to) * C / 2;
  const onRow = [row.at * C + 50, middle(row)], onColumn = [middle(column), column.at * C + 50], full = cells.length * C * C === mid(0) * mid(1) * 4;
  const [ny, nx] = full ? [mid(0), mid(1)] : row.to - row.from >= column.to - column.from ? onRow : onColumn;
  const bone = () => {
    const v = h.axis === 'v', l = v ? column : row, n = (l.to - l.from) * C;
    const len = n > C ? 170 : 92, t = len / 2, count = Math.max(2, Math.round((len - 58) / 19)), at = i => -t + 32 + (i + .5) * (len - 62) / count;
    const ribs = Array.from({length: count}, (_, i) => `M-10 ${at(i).toFixed(1)}H10`).join(''), spine = `M0 ${-t + 26}V${t - 24}`;
    const ends = `M0 ${-t}Q4 ${-t} 18 ${-t + 17} 22 ${-t + 28} 12 ${-t + 29}H-12Q-22 ${-t + 28}-18 ${-t + 17}-4 ${-t} 0 ${-t}ZM0 ${t - 28}Q8 ${t - 28} 14 ${t - 33} 22 ${t - 24} 16 ${t - 15} 6 ${t} 0 ${t}T-16 ${t - 15}Q-22 ${t - 24}-14 ${t - 33}-8 ${t - 28} 0 ${t - 28}Z`;
    return `<g transform="translate(${full ? `${mid(1)} ${mid(0)}` : v ? `${onColumn[1]} ${onColumn[0]}` : `${onRow[1]} ${onRow[0]}`}) rotate(${v ? 0 : -90})" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="${spine}${ribs}" stroke="#5a3a34" stroke-width="13"/><path d="${ends}" stroke="#5a3a34" stroke-width="5"/><path d="${spine}${ribs}" stroke="#fff8ea" stroke-width="8"/><path d="${ends}" fill="#fff8ea"/><circle cx="5" cy="${-t + 16}" r="3" fill="#3a2420"/><path d="M0 ${t - 17}v8M-8 ${t - 19}l-3 5M8 ${t - 19}l3 5" stroke="#c9b48f" stroke-width="2.500"/></g>`;
  };
  const ring = (inset, fill) => `<path d="${outline(cells, -inset, Math.max(1.5, 13 - inset), 3 + inset * .8)}" fill="${fill}"/>`;
  if (h.rope) return rope(h, id);
  if (h.hands) return `<path d="${outline(cells, -5, 13)}" fill="#a58d70" stroke="#4d3826" stroke-width="5"/><path d="${outline(cells, -14, 8)}" fill="none" stroke="#6d553e" stroke-width="4"/>${cells.map(([r, c]) => `<path transform="translate(${c * C} ${r * C})" d="M22 32Q36 20 50 32T78 32M22 52Q36 40 50 52T78 52M22 72Q36 60 50 72T78 72" fill="none" stroke="#7d6449" stroke-width="5" stroke-linecap="round"/>`).join('')}${number(nx, ny + 17, h.hands, 50, '#4d3826')}`;
  if (h.sand) return `${ring(0, '#6b5540')}${ring(3.4, '#efeae0')}${ring(7.6, '#d7cfbf')}${ring(11.6, '#a99679')}<path d="${outline(cells, -14.5, 1, 12)}" fill="#e6dcc5"/><clipPath id="c${id}"><path d="${outline(cells, -14.5, 1, 12)}"/></clipPath><g clip-path="url(#c${id})">${cells.map(([r, c]) => `<g transform="translate(${c * C} ${r * C})">${SAND}</g>`).join('')}</g>${h.axis ? bone() : ''}`;
  if (h.ice > 0) return `<clipPath id="c${id}"><path d="${outline(cells, -8, 5, 12)}"/></clipPath>${ring(0, '#007697')}${ring(3.8, '#00d7fd')}${ring(8, '#6fe7e6')}<g clip-path="url(#c${id})">${cells.map(([r, c]) => `<g transform="translate(${c * C} ${r * C})">${ICE}</g>`).join('')}</g>${number(nx, ny + 18, h.ice, 52)}`;
  // Seen from above: the walls of the hole are lit at the top, and its dark ground is the same shape, lower down and out of focus.
  const [fur, line, top, deep] = colour(h.k), next = h.layers[0] && colour(h.layers[0].k), e = next ? 6.4 : 0, wall = next ? 17 : 11.7;
  let s = `<defs><clipPath id="c${id}"><path d="${outline(cells, -wall, 1.5, 12)}"/></clipPath><filter id="f${id}" filterUnits="userSpaceOnUse" x="-60" y="-60" width="${mid(1) * 2 + 160}" height="${mid(0) * 2 + 160}"><feGaussianBlur stdDeviation="9 18"/></filter></defs>` +
    (next ? ring(0, next[1]) + ring(3.9, next[0]) : '') + ring(e, line) + ring(next ? 8.8 : 3.8, fur) + ring(wall, top) +
    `<g clip-path="url(#c${id})"><path d="${outline(cells, 11 - wall - 10, 6)}" transform="translate(0 46)" fill="${deep}" filter="url(#f${id})"/></g>`;
  if (h.k[1]) s += STARS(nx, ny) + (!full && cells.length > 3 ? (ny === onRow[0] && nx === onRow[1] ? STARS(onColumn[1], onColumn[0]) : STARS(onRow[1], onRow[0])) : '');
  let badge = '';
  if (h.need > 0 || h.gone) { const [x, y] = [(c1 + 1) * C - 47.7, under ? r1 * C + .3 : (r1 + 1) * C - 47.7]; badge = `<rect x="${x + 1.7}" y="${y + 1.7}" width="44" height="44" rx="12" fill="${fur}" stroke="${line}" stroke-width="3.400"/>${number(x + 22.5, y + 37.5, h.need)}`; }
  s += badge + (h.axis ? bone() : '');
  if (h.gates) s += h.gates.map(FENCE).join('');
  if (h.lock?.n > 0) {
    // Bars along both lines where they cross in the middle, else along the longer one, or the upright one.
    const [f, o] = colour(h.lock.key), metal = h.lock.key === 'w' ? '#dfeaf0' : f, both = full ? mid(0) === mid(1) : onRow + '' === onColumn + '', wide = row.to - row.from > column.to - column.from;
    const [ny, nx] = full ? [mid(0), mid(1)] : wide ? onRow : onColumn, bar = (l, at, flat) => [-13, 13].map(o => flat ? `M${l.from * C + 5} ${at + o}H${l.to * C - 5}` : `M${at + o} ${l.from * C + 5}V${l.to * C - 5}`).join('');
    const bars = (wide || both ? bar(row, ny, true) : '') + (!wide || both ? bar(column, nx, false) : '');
    s += `<path d="${bars}" stroke="${o}" stroke-width="11"/><path d="${bars}" stroke="${metal}" stroke-width="6"/><g transform="translate(${nx} ${ny})"><path d="M-15-8V-22A15 15 0 0 1 15-22V-8" fill="none" stroke="${o}" stroke-width="13"/><path d="M-15-8V-22A15 15 0 0 1 15-22V-8" fill="none" stroke="${metal}" stroke-width="7"/><rect x="-25" y="-10" width="50" height="42" rx="9" fill="${metal}" stroke="${o}" stroke-width="4"/>${number(0, 25, h.lock.n, 40)}</g>`;
  }
  return s;
}
// Cats in a box above or beside the board show their faces, those below it their backs. A cat on a tower lies down.
export function box(b) { // the side of a box that opens onto the board has no flap
  const [front, second] = b.queue, n = b.queue.length, up = b.dir === 'up', down = b.dir === 'down';
  const base = '<path d="M9 86H90V97Q90 103 84 103H15Q9 103 9 97Z" fill="#e89c9c" stroke="#cf8583" stroke-width="2"/><rect x="8" y="8" width="84" height="80" rx="8" fill="#ffc3c1"/><path d="M2 9H12V70Q12 80 22 80H78Q88 80 88 70V9H98V74Q98 92 80 92H20Q2 92 2 74Z" fill="#cdb594" stroke="#8a7155" stroke-width="3.500" stroke-linejoin="round"/>';
  if (b.tower) return base + (n ? (front.k ? picture('lying-' + front.k[0], -30) + (front.k[1] ? STAR(76, 2, .9) : '') + `<g transform="translate(4 -21) scale(.92)">${held(front)}</g>` : `<g transform="translate(9 -14) scale(.82)">${HIDDEN}</g>`) + number(49, 103, n, 44) : '');
  const show = (q, y) => q ? `<g transform="translate(0 ${y})">${!q.k ? HIDDEN : down ? picture('behind-' + q.k[0], -20) + (q.k[1] ? STAR(73.5, -7, 1) : '') : cat(q.k, q)}</g>` : '';
  const cats = down ? show(front, front?.k ? 0 : -19) + show(second, second?.k ? 35 : 16) + [front, second].map((q, i) => q ? `<g transform="translate(0 ${35 * i - 65})">${held(q)}</g>` : '').join('') : show(second, up ? -14 : -30) + show(front, up ? 19 : -8), yarn = second && colour(second.k || 'w'), top = down ? 4 : -9;
  return `<g stroke="#7a4f12" stroke-width="4" stroke-linejoin="round"><path d="M6 ${top}H95V84H6Z" fill="#8b691b"/><path d="M8 ${top + 2}H93V${top + 24}H8Z" fill="#a57e27" stroke="none"/><path d="${b.dir === 'right' ? '' : `M6 ${top + 2} -5 ${top - 4}V66L6 74Z`}${b.dir === 'left' ? '' : `M95 ${top + 2} 106 ${top - 4}V66L95 74Z`}" fill="#e1af46"/></g>
<svg x="-20" y="-60" width="140" height="146" viewBox="-20 -60 140 146">${cats}</svg>
<g stroke="#7a4f12" stroke-width="4" stroke-linejoin="round"><path d="M6 74H95V96Q95 100 91 100H10Q6 100 6 96Z" fill="${up ? '#c3952f' : '#8b691b'}"/>${up ? '' : '<path d="M8 75H93V88H8Z" fill="#e1af46" stroke-width="3"/>'}</g>
${second ? `<path d="M10 110Q2 118-6 110T-30 111" fill="none" stroke="${yarn[1]}" stroke-width="4.500" stroke-linecap="round"/><circle cx="6" cy="87" r="24" fill="${yarn[0]}" stroke="${yarn[1]}" stroke-width="4"/><path d="M-12 78Q6 66 22 74M-14 92Q8 72 27 84M-4 104Q14 86 28 94" fill="none" stroke="${second.k ? yarn[2] : '#dfe9ec'}" stroke-width="4" opacity=".5"/>${number(6, 102, n, 42)}` : ''}`;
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
    out.push(['b' + i, box(q), (q.c + d[1]) * C, (q.r + d[0]) * C]);
  });
  return out;
}
const FRAME = {'': ['#60b3cf', '#135672', '#4393b7'], 'Hard': ['#9d60cf', '#4b1372', '#8742b7'], 'Super Hard': ['#d1608b', '#731336', '#b9436c']};
export function backdrop(game, kind = '') {
  const b = game.b, cells = [], [wall, edge, side] = FRAME[kind] ?? FRAME[''], inside = new Set(b.walls.map(q => q + ''));
  for (let r = 0; r < b.h; r++) for (let c = 0; c < b.w; c++) if (!inside.has(r + ',' + c)) cells.push([r, c]);
  const ring = outline(cells, 28, 28), at = (d, y, rest) => `<path d="${d}" transform="translate(0 ${y})" ${rest}/>`, line = `stroke="${edge}" stroke-width="6" stroke-linejoin="round"`;
  return `<g fill="${edge}" fill-opacity=".085">${Array.from({length: 15}, (_, i) => 88 - i * 3).map(y => at(ring, y, '')).join('')}</g>` + at(ring, 9, `fill="${edge}" ${line}`) + at(ring, -9, `fill="${edge}" ${line}`) + at(ring, 8, `fill="${side}"`) + at(ring, 3, `fill="${wall}"`) + at(ring, -8, `fill="${wall}"`) +
    at(outline(cells, 3, 1, 16), -5, `fill="${side}"`) + at(outline(cells, 3, 1, 16), 0, `fill="${edge}"`) + at(outline(cells, 0, 1, 18), 0, 'fill="#fbe9df"') + cells.map(([r, c]) => `<rect x="${c * C + 3}" y="${r * C + 3}" width="94" height="94" rx="9" fill="#f3cfb7"/>`).join('');
}
export function view(b) {
  const m = {l: 40, r: 40, t: 44, b: 118};
  for (const q of b.boxes ?? []) if (!q.tower) { if (q.dir === 'left' && q.c === 0) m.l = 136; if (q.dir === 'right' && q.c === b.w - 1) m.r = 116; if (q.dir === 'up' && q.r === 0) m.t = 118; if (q.dir === 'down' && q.r === b.h - 1) m.b = 124; }
  if (b.boxes?.some(q => !q.tower && q.c === 0)) m.l = Math.max(m.l, 60);
  return [-m.l, -m.t, b.w * C + m.l + m.r, b.h * C + m.t + m.b];
}
export function svg(board, {kind = '', id = 'x', label = 'A board', arrow = ''} = {}) {
  const g = new Game(board), v = view(board);
  return `<svg class="board" viewBox="${v.join(' ')}" role="img" aria-label="${label}">${backdrop(g, kind)}${items(g, id).map(([, s, x, y]) => `<g transform="translate(${x} ${y})">${s}</g>`).join('')}${arrow}</svg>`;
}

// ---------- on the page ----------
let count = 0;
const make = (tag, attrs = {}) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };
const STILL = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)');
const SPARKS = ['#ff8f86', '#8fd0fb', '#b99bf7', '#a4ee86', '#ffffff', '#fb9cdc'], SPARK = 'M0-15 4.500-5 15-4 7 4 9 15 0 9-9 15-7 4-15-4-4.500-5Z';
export class Player {
  // el gets the board. done(state) is called with 'won', 'lost' or 'moved'.
  constructor(el, board, {kind = '', play = true, label = 'A board to play with', done = () => {}} = {}) {
    Object.assign(this, {el, board, kind, play, done, id: 'p' + count++ + '_', tool: null});
    const v = view(board);
    el.innerHTML = `<svg class="board${play ? ' live' : ''}" viewBox="${v.join(' ')}" role="img" aria-label="${label}" style="--w:${v[2]};--h:${v[3]}"><g></g><g></g><g class="arrow"></g><g class="over"></g></svg>`;
    this.svg = el.firstChild; [this.under, this.layer, this.arrowLayer, this.top] = this.svg.children; this.passing = new Set(); this.falls = 0; this.ends = [];
    this.svg.insertAdjacentHTML('afterbegin', backdrop(new Game(board), kind));
    this.reset();
    if (play) this.listen();
  }
  reset() { this.show(new Game(this.board)); this.over = false; clearInterval(this.clock); this.clock = null; }
  show(game, goesOn = false) { this.stop(); this.game = game; this.nodes ??= new Map(); this.sync(goesOn); }
  // With `lively`, what changed since the last time is shown the way the game shows it.
  sync(lively = false) {
    const seen = new Set(), b = this.game.b, now = performance.now();
    if (!lively) { this.passing.forEach(el => el.remove()); this.passing.clear(); }
    if (lively) b.holes.forEach((h, i) => {
      const n = this.nodes.get('h' + i); if (!n) return;
      const here = new Set(h.gone ? n.cells : h.cells.map(([r, c]) => (r + h.r) + ',' + (c + h.c)));
      if (!h.sand) for (const q of n.cells) if (!here.has(q)) this.trail(q.split(','), colour(n.k)[0]);
    });
    for (const [key, html, x, y] of items(this.game, this.id)) {
      seen.add(key);
      let n = this.nodes.get(key);
      if (!n) { const el = make('g'); el.dataset.key = key; n = {el, body: el.appendChild(make('g')), until: 0}; this.nodes.set(key, n); this.layer.append(el); }
      if (n.html !== html) { n.html = html; n.body.innerHTML = html; }
      n.el.style.transform = `translate(${x}px,${y}px)`;
      if (key[0] === 'h') { const h = b.holes[key.slice(1)]; n.k = h.k; n.cells = h.cells.map(([r, c]) => (r + h.r) + ',' + (c + h.c)); }
    }
    const fell = this.game.fell.splice(0);
    if (lively) for (const f of fell) this.fall(f);
    for (const [key, n] of this.nodes) if (!seen.has(key)) {
      this.nodes.delete(key);
      const h = key[0] === 'h' && b.holes[key.slice(1)];
      if (!lively || key[0] === 'c' && b.cats[key.slice(1)].by !== undefined && !b.cats[key.slice(1)].far) { n.el.remove(); continue; }
      // A full hole shows its 0 until the last cat is down, and then closes.
      if (h && n.until > now) { n.el.style.transform = `translate(${h.c * C}px,${h.r * C}px)`; n.body.innerHTML = hole({...h, k: n.k, need: 0}, this.id + key.slice(1)); }
      this.pass(n.el, () => n.el.classList.add('gone'), n.until > now ? n.until - now + 300 : 0, 220);
    }
    // Later things lie on top; order only matters when something was added again.
    if (this.order !== [...seen].join()) { this.order = [...seen].join(); for (const k of seen) this.layer.append(this.nodes.get(k).el); }
  }
  // Keeps an element that is only there for a moment: `begin` after `wait` ms, and away `long` ms later.
  pass(el, begin, wait, long) { this.passing.add(el); setTimeout(begin, wait); setTimeout(() => { el.remove(); this.passing.delete(el); }, wait + long); }
  trail([r, c], fill) {
    const el = make('rect', {x: c * C + 3, y: r * C + 3, width: 94, height: 94, rx: 9, fill, class: 'trail', style: `--strong:${fill === INK.w[0] ? .35 : .8}`});
    this.under.append(el); this.pass(el, () => {}, 0, 300);
  }
  // A cat over a hole: it shuts its eyes, bows, and tumbles down behind the lower edge.
  fall({k, j, r, c, from}) {
    const n = this.nodes.get('h' + j), h = this.game.b.holes[j]; if (!n) return;
    // Cats out of a box come one after the other. Cats taken together fall together, and only their voices take turns.
    const now = performance.now(), wait = from ? Math.max(0, (n.next ?? 0) - now) : 0; if (from) n.next = now + wait + 270;
    let low = r; while (h.cells.some(q => q[0] === low + 1 && q[1] === c)) low++;
    const deep = (low - r + 1) * C, bow = wait + (from ? 170 : 80), tumble = bow + 130, long = 260 + (low - r) * 90, id = `${this.id}f${this.falls++}`;
    const el = make('g', {class: 'fall'});
    el.innerHTML = `<clipPath id="${id}">${h.cells.map(([y, x]) => `<rect x="${x * C + (h.cells.some(q => q[0] === y && q[1] === x - 1) ? 0 : 5)}" y="${y * C - 60}" width="${h.cells.some(q => q[0] === y && q[1] === x + 1) ? 100 : 90}" height="${h.cells.some(q => q[0] === y + 1 && q[1] === x) ? 160 : 152}"/>`).join('')}</clipPath><g clip-path="url(#${id})"><g transform="translate(${c * C} ${r * C})"><g class="sit" style="--wait:${wait}ms;--bow:${bow}ms;--x:${(from?.[1] ?? 0) * 80}px;--y:${(from?.[0] ?? 0) * 80}px"><g>${cat(k)}</g></g><g class="bow" style="--bow:${bow}ms;--tumble:${tumble}ms">${picture('bow-' + k[0])}</g><g class="tumble" style="--tumble:${tumble}ms;--long:${long}ms;--deep:${deep}px">${picture('tumble-' + k[0])}</g></g></g>`;
    this.last = k; this.ends.push(n); n.el.append(el); n.until = Math.max(n.until, now + tumble + long);
    const voice = Math.max(now + tumble, (this.voice ?? 0) + 170); this.voice = voice;
    this.pass(el, () => { globalThis.play?.('cat', (voice - now - tumble) / 1000); this.stars(n, r, c); }, tumble, long);
  }
  stars(n, r, c) {
    if (STILL?.matches || !this.svg.isConnected) return;
    const at = new DOMMatrix(getComputedStyle(n.el).transform);
    SPARKS.toSorted(() => Math.random() - .5).slice(0, 4).forEach((fill, i) => {
      const el = make('path', {d: SPARK, fill}), x = at.e + c * C + 50, y = at.f + r * C + 40, vx = (Math.random() - .5) * 190, up = 130 + Math.random() * 130, frames = [];
      for (let s = 0; s <= 10; s++) { const t = s / 10 * 1.1; frames.push({transform: `translate(${x + vx * t}px,${y - up * t * 2 + 420 * t * t}px) rotate(${vx * t}deg) scale(${Math.min(1, .35 + t * 2.5)})`, opacity: t < .5 ? .95 : .95 * (1.1 - t) / .6}); }
      this.top.append(el); el.animate(frames, {duration: 1100, delay: 120 + i * 60, fill: 'both'}); this.pass(el, () => {}, 0, 1500);
    });
  }
  // GREAT, fireworks, and a cat that jumps for joy.
  great() {
    const v = view(this.game.b), mx = v[0] + v[2] / 2, k = this.last ?? 'r', size = Math.min(v[2], v[3]), el = make('g', {class: 'great'});
    const burst = (x, y, wait) => `<g transform="translate(${x} ${y})">${Array.from({length: 26}, (_, i) => `<g transform="rotate(${i * 360 / 26 + i % 2 * 5})"><rect class="ray" y="-2.500" width="17" height="5" rx="2.500" fill="${['#ffe11a', '#ff5a3c', '#8fe04a'][i % 3]}" style="--wait:${wait}ms;--far:${size * (.15 + i % 2 * .05)}px"/></g>`).join('')}</g><rect class="rocket" x="${x - 3}" y="${y}" width="6" height="${size * .13}" rx="3" fill="#ffe93b" style="--wait:${wait - 420}ms;--far:${size * .5}px"/>`;
    el.innerHTML = `<rect class="dark" x="${v[0]}" y="${v[1]}" width="${v[2]}" height="${v[3]}" rx="24"/>${burst(mx - size * .27, v[1] + v[3] * .34, 450)}${burst(mx + size * .26, v[1] + v[3] * .24, 700)}${burst(mx - size * .1, v[1] + v[3] * .55, 1150)}${burst(mx + size * .3, v[1] + v[3] * .6, 1500)}<clipPath id="${this.id}w"><rect x="${v[0]}" y="${v[1]}" width="${v[2]}" height="${v[3]}" rx="24"/></clipPath><g clip-path="url(#${this.id}w)"><g transform="translate(${mx} ${v[1] + v[3] * .56}) scale(${size / 260})"><g class="jump" style="--from:${v[3] * 170 / size}px"><g transform="translate(-50 -50)">${picture('tumble-' + k[0])}</g></g></g></g><g transform="translate(${mx} ${v[1] + v[3] * .19}) scale(${size / 620})"><text class="num word">GREAT</text></g>`;
    this.top.append(el); globalThis.play?.('win'); this.pass(el, () => {}, 0, 2600);
  }
  // Plays one drag of a solution, cell by cell.
  run(game, {h, d}, then) {
    this.stop(); this.show(new Game(game.b), true); const g = this.game, group = g.group(h), pace = Math.min(65, 620 / d.length); let i = 0;
    globalThis.play?.('tap');
    this.turn = setInterval(() => {
      if (i < d.length && !g.b.holes[h].gone && g.step(h, ...d[i++])) return this.sync(true);
      this.stop(); g.serve(group); this.sync(true); globalThis.play?.('drop'); this.finish(); then();
    }, pace);
  }
  stop() { clearInterval(this.turn); }
  // The time until the last cat is down, and what to do then if that was all.
  finish(then = () => {}) {
    if (this.game.left) return;
    const now = performance.now(), until = Math.max(0, ...this.ends.map(n => n.until - now)), game = this.game;
    this.ends = []; setTimeout(() => { if (this.game === game && this.svg.isConnected) { this.great(); then(); } }, until + 350);
  }
  cell(e) { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.svg.getScreenCTM().inverse()); return [p.y / C, p.x / C]; }
  tick() {
    if (this.clock || !this.game.b.cats.some(c => c.angry && !c.gone)) return;
    this.clock = setInterval(() => {
      if (this.over || !this.svg.isConnected) return clearInterval(this.clock);
      for (const c of this.game.b.cats) if (c.angry && !c.gone && --c.angry <= 0) { this.over = true; this.done('lost'); }
      this.sync(true);
    }, 1000);
  }
  after() { this.sync(true); if (!this.game.left) { this.over = true; clearInterval(this.clock); this.finish(() => this.done('won')); } else this.done('moved'); }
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
      this.nodes.get('h' + i).el.classList.add('held'); globalThis.play?.('tap');
    });
    this.svg.addEventListener('pointermove', e => {
      if (!held || this.over) return;
      const h = this.game.b.holes[held.i], [r, c] = this.cell(e);
      for (let n = 0; n < 12 && !h.gone; n++) {
        const dy = r - .5 - (h.r + held.r), dx = c - .5 - (h.c + held.c), ways = [];
        if (Math.abs(dy) > .55) ways.push([Math.abs(dy), Math.sign(dy), 0]);
        if (Math.abs(dx) > .55) ways.push([Math.abs(dx), 0, Math.sign(dx)]);
        if (!ways.sort((a, b) => b[0] - a[0]).some(([, y, x]) => this.game.step(held.i, y, x))) break;
        held.moved = true; this.sync(true);
      }
      if (held.moved) this.tick();
    });
    const drop = () => {
      if (!held) return;
      this.nodes.get('h' + held.i)?.el.classList.remove('held'); globalThis.play?.('drop');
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
