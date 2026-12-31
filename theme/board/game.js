// The rules of the game, without any drawing. Also runs in node, where the build uses it to check every board.
//
// A board is plain data:
//   w, h      size in cells
//   walls     [[r, c], ...]
//   cats      [{r, c, k}, ...]             k is a colour letter, see constants.js
//   holes     [{r, c, cells, k, need}, ...] cells are [row, column] offsets from r, c; need is the number of cats it takes
//   boxes     [{r, c, queue: [{k}, ...]}, ...]
//   ties      [[hole, hole], ...]
// Pieces add their own fields to these. Each file in pieces/ describes the fields it adds.
import {SIDES, isMouse, sideOf} from './constants.js';
import {BOOSTERS} from './boosters.js';
import {hooks, boxKind} from './pieces/index.js';

export class Game {
  constructor(board) {
    const b = (this.b = structuredClone(board));
    b.walls ??= [];
    b.boxes ??= [];
    b.ties ??= [];
    b.cats ??= [];
    this.wall = new Set(b.walls.map(([r, c]) => r + ',' + c));
    b.holes.forEach(h => {
      h.layers ??= [];
    });
    for (const prepare of hooks('prepare')) prepare(this);
    b.holes.forEach(h => {
      h.need ??= h.sand ? 0 : h.cells.length;
    });
    // Every cat that fell into a hole since the drawing last looked: {k, j, r, c, from}.
    // j is the hole, r and c are the cell inside it, from is the direction it came from if it left a box.
    this.fell = [];
  }

  floor(r, c) {
    return r >= 0 && c >= 0 && r < this.b.h && c < this.b.w && !this.wall.has(r + ',' + c);
  }
  // Every hole, with those that a scratcher still hides: their numbers count down there too.
  get allHoles() {
    return this.b.holes.flatMap(h => [h, ...(h.under?.holes ?? [])]);
  }
  holeAt(r, c) {
    return this.b.holes.findIndex(h => !h.gone && h.cells.some(([y, x]) => y + h.r === r && x + h.c === c));
  }
  catAt(r, c) {
    return this.b.cats.find(q => !q.gone && q.r === r && q.c === c);
  }
  get left() {
    return (
      this.b.cats.filter(c => !c.gone).length +
      this.b.holes.filter(h => !h.gone && h.bowl).length +
      this.b.boxes.reduce((n, b) => n + b.queue.length, 0) +
      this.b.holes.reduce((n, h) => n + hooks('hidden').reduce((m, hidden) => m + hidden(h), 0), 0)
    );
  }

  // The hole and all others that move along with it.
  group(i) {
    const group = new Set([i]);
    for (const j of group) for (const partners of hooks('partners')) for (const o of partners(this.b, j)) group.add(o);
    return [...group].filter(j => !this.b.holes[j].gone);
  }

  stuck(i) {
    const h = this.b.holes[i];
    return !!h.gone || hooks('holds').some(holds => holds(h));
  }

  // Does the hole take cats now, if it is not sand and has the right colour?
  shut(h) {
    return hooks('shut').some(shut => shut(h));
  }

  // Can a cat fall into this cell of the hole when it comes in from `side`?
  open(h, y, x, side) {
    return !hooks('refuses').some(refuses => refuses(h, y, x, side));
  }

  // The hole whose bowl stands on this cell, or -1.
  bowlAt(r, c) {
    return this.b.holes.findIndex(h => !h.gone && h.bowl && h.r + h.bowl.dr === r && h.c + h.bowl.dc === c);
  }

  // The cat in a hole's bowl, as it is when it stands on (r, c). `bowl` says which hole it leaves.
  bowlCat(j, r, c) {
    const {dr, dc, ...cat} = this.b.holes[j].bowl;
    return {...cat, r, c, bowl: j};
  }

  // Moves a hole and its group by one cell. Returns false and changes nothing if something is in the way.
  // A cat in a bowl moves with its hole. It falls into the hole it reaches if that hole has its colour, whichever of the
  // two moves, and a fence on that side blocks it. Then its bowl goes.
  step(i, dr, dc) {
    const group = this.group(i),
      ahead = sideOf(dr, dc),
      caught = [];
    for (const j of group) {
      const h = this.b.holes[j];
      if (this.stuck(j) || hooks('blocksMove').some(blocks => blocks(h, dr, dc))) return false;
      let count = 0;
      for (const [y, x] of h.cells) {
        const r = h.r + y + dr,
          c = h.c + x + dc;
        if (!this.floor(r, c) || hooks('bars').some(bars => bars(this.b, h, r, c))) return false;
        const carried = this.bowlAt(r, c);
        if (carried >= 0 && !group.includes(carried)) {
          if (h.sand || this.b.holes[carried].bowl.k !== h.k || this.shut(h) || ++count > h.need || !this.open(h, y, x, ahead)) return false;
          caught.push([j, this.bowlCat(carried, r, c)]);
          continue;
        }
        const other = this.holeAt(r, c);
        if (other >= 0 && !group.includes(other)) return false;
        const cat = this.catAt(r, c);
        if (!cat) continue;
        if (h.sand || cat.k !== h.k || this.shut(h) || hooks('keeps').some(keeps => keeps(cat))) return false;
        if (++count > h.need || !this.open(h, y, x, ahead)) return false;
        caught.push([j, cat]);
      }
      if (h.bowl) {
        // The bowl itself: where it goes, a hole of its colour may take the cat, or it is blocked.
        const r = h.r + h.bowl.dr + dr,
          c = h.c + h.bowl.dc + dc;
        if (!this.floor(r, c) || hooks('bars').some(bars => bars(this.b, h, r, c))) return false;
        const other = this.holeAt(r, c);
        // A cell of the moving group is left by the same move, so the bowl may go where its own hole was.
        if (other >= 0 && group.includes(other)) continue;
        if (other >= 0) {
          const t = this.b.holes[other],
            cat = this.bowlCat(j, r, c);
          if (t.sand || cat.k !== t.k || this.shut(t) || caught.filter(([k]) => k === other).length >= t.need) return false;
          if (!this.open(t, r - t.r, c - t.c, ahead)) return false;
          caught.push([other, cat]);
        } else {
          const there = this.bowlAt(r, c);
          if (this.catAt(r, c) || (there >= 0 && !group.includes(there))) return false;
        }
      }
    }
    // Where each bowl was before this step: a hole that is full first leaves its cat there.
    for (const j of group) {
      const h = this.b.holes[j];
      if (h.bowl) h.bowlBefore = [h.r + h.bowl.dr, h.c + h.bowl.dc];
    }
    for (const j of group) {
      this.b.holes[j].r += dr;
      this.b.holes[j].c += dc;
    }
    // First, as a carrying hole that is full in this same step would put its cat on the floor as well.
    for (const [, cat] of caught) if (cat.bowl !== undefined) this.b.holes[cat.bowl].bowl = null;
    for (const [j, cat] of caught) {
      const h = this.b.holes[j];
      cat.gone = true;
      cat.by = j;
      this.fell.push({k: cat.k, j, r: cat.r - h.r, c: cat.c - h.c});
      this.took(j, cat);
    }
    for (const j of group) delete this.b.holes[j].bowlBefore;
    return true;
  }

  // Counts a cat for hole j. Returns true if that filled the hole, or its current layer.
  took(j, cat) {
    const h = this.b.holes[j];
    for (const catTaken of hooks('catTaken')) catTaken(this, cat);
    h.need--;
    if (h.need > 0) return false;
    if (!hooks('refill').some(refill => refill(h))) this.close(j);
    // The mouse of a cheese does not count as a full hole for ice, dynamite and the like.
    else if (!isMouse(cat.k)) this.filled();
    return true;
  }

  close(j) {
    this.b.holes[j].gone = true;
    for (const holeClosed of hooks('holeClosed')) holeClosed(this, j);
    this.filled();
  }

  // A hole closed, or one layer of it is full and the next has opened.
  filled() {
    for (const holeFilled of hooks('holeFilled')) holeFilled(this);
  }

  // Lets waiting cats jump out of boxes into the holes beside them, after the holes in `moved` came to rest.
  // pick(box, holes) is asked for the colour of a cat whose colour is not known.
  serve(moved, pick) {
    const fresh = new Set(moved);
    for (let again = true; again;) {
      again = false;
      for (const b of this.b.boxes) {
        const kind = boxKind(b),
          doors = kind.doors(b);
        while (b.queue.length) {
          const holeBehind = d => {
            const j = this.holeAt(...d),
              h = this.b.holes[j];
            return h && this.open(h, d[0] - h.r, d[1] - h.c, kind.entry(b, d)) ? j : -1;
          };
          const ready = j =>
            j >= 0 &&
            !this.stuck(j) &&
            !this.shut(this.b.holes[j]) &&
            !this.b.holes[j].sand &&
            this.b.holes[j].need > 0 &&
            (kind.alwaysOpen || fresh.has(j));
          const near = [...new Set(doors.map(holeBehind))]
            .filter(ready)
            .sort((x, y) => moved.includes(y) - moved.includes(x));
          const front = b.queue[0];
          if (!front.k && pick) front.k = pick(b, near) ?? '';
          const j = near.find(j => this.b.holes[j].k === front.k);
          if (j === undefined) break;
          const door = doors.find(d => this.holeAt(...d) === j),
            h = this.b.holes[j];
          this.fell.push({k: front.k, j, r: door[0] - h.r, c: door[1] - h.c, from: SIDES[kind.entry(b, door)]});
          b.queue.shift();
          again = true;
          // A hole that changed its layer only takes cats from boxes again after its next move.
          if (this.took(j, front)) fresh.delete(j);
        }
      }
    }
  }

  // Has the last drag lost the level?
  get lost() {
    return hooks('lost').some(lost => lost(this));
  }

  // One whole drag: a list of [row, column] steps, then the boxes. Returns false if it is blocked on the way or loses the level.
  drag(i, steps, pick) {
    const group = this.group(i);
    for (const [r, c] of steps) if (this.b.holes[i].gone || !this.step(i, r, c)) return false;
    this.serve(group, pick);
    return !this.lost;
  }

  // Uses a booster on a cell. Returns false if there is nothing it works on.
  use(booster, r, c) {
    return BOOSTERS[booster].use(this, r, c);
  }
}
