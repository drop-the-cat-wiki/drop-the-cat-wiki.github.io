// A board on the page: shows a Game as SVG, keeps it up to date, and lets the visitor drag the holes.
import {CELL, isMouse} from './constants.js';
import {Game} from './game.js';
import {hooks} from './pieces/index.js';
import {backdrop, items, view} from './draw/scene.js';
import {drawHole} from './draw/hole.js';
import {Effects} from './effects.js';
import {svgElement} from './svg-element.js';
import {play} from '../sound.js';

let count = 0;
const cellsOf = h => h.cells.map(([r, c]) => r + h.r + ',' + (c + h.c));

export class Player {
  // Fills `el` with the board. done(state) is called after each move with 'moved', 'won' or 'lost'.
  constructor(el, board, {kind = '', interactive = true, label = 'A board to play with', done = () => {}} = {}) {
    Object.assign(this, {board, done, id: `p${count++}_`, booster: null});
    const area = view(board);
    el.innerHTML = `<svg class="board${interactive ? ' live' : ''}" viewBox="${area.join(' ')}" role="img" aria-label="${label}">${backdrop(new Game(board), kind)}</svg>`;
    this.svg = el.firstChild;
    // From the lowest to the topmost.
    const [trails, pieces, arrow, top] = ['trails', 'pieces', 'arrow', 'over'].map(name =>
      this.svg.appendChild(svgElement('g', {class: name})),
    );
    Object.assign(this, {
      pieces,
      arrowLayer: arrow,
      nodes: new Map(),
      effects: new Effects({svg: this.svg, trails, top, area, id: this.id}),
    });
    this.reset();
    if (interactive) this.listen();
  }

  reset() {
    this.show(new Game(this.board));
    this.over = false;
    this.stopClock();
  }

  // Shows another state of the board at once, without animation.
  show(game) {
    this.stop();
    this.game = game;
    this.sync(false);
  }

  // Brings the drawing in line with the game. With `lively`, the changes are animated the way the game does it.
  sync(lively = true) {
    const b = this.game.b,
      seen = new Set();
    if (!lively) this.effects.clear();
    else b.holes.forEach((h, i) => this.trail(h, this.nodes.get('h' + i)));

    for (const [key, svg, x, y] of items(this.game, this.id)) {
      seen.add(key);
      const node = this.nodes.get(key) ?? this.addNode(key);
      if (node.svg !== svg) {
        node.svg = svg;
        node.body.innerHTML = svg;
      }
      node.el.style.transform = `translate(${x}px,${y}px)`;
      if (key[0] === 'h') {
        const h = b.holes[key.slice(1)];
        node.k = h.k;
        node.cells = cellsOf(h);
      }
    }

    const fell = this.game.fell.splice(0);
    if (lively) for (const cat of fell.filter(q => !isMouse(q.k))) this.effects.fall(this.nodes.get('h' + cat.j), b.holes[cat.j], cat);

    for (const [key, node] of this.nodes) {
      if (seen.has(key)) continue;
      this.nodes.delete(key);
      this.removeNode(key, node, lively);
    }
    // Elements added later lie on top, so the order has to be restored when the set of pieces changed.
    const order = [...seen].join();
    if (this.order !== order) {
      this.order = order;
      for (const key of seen) this.pieces.append(this.nodes.get(key).el);
    }
  }

  addNode(key) {
    const el = svgElement('g', {'data-key': key}),
      node = {el, body: el.appendChild(svgElement('g'))};
    this.nodes.set(key, node);
    this.pieces.append(el);
    return node;
  }

  removeNode(key, node, lively) {
    const i = key.slice(1),
      caught = key[0] === 'c' && this.game.b.cats[i].by !== undefined;
    // A caught cat goes on as part of the falling animation in its hole.
    if (!lively || caught) return node.el.remove();
    if (key[0] === 'h' && this.effects.busy(node)) {
      const h = this.game.b.holes[i];
      node.el.style.transform = `translate(${h.c * CELL}px,${h.r * CELL}px)`;
      node.body.innerHTML = drawHole({...h, k: node.k, need: 0}, this.id + i);
    }
    this.effects.close(node);
  }

  trail(h, node) {
    if (!node || h.sand) return;
    const here = new Set(h.gone ? node.cells : cellsOf(h));
    for (const cell of node.cells) if (!here.has(cell)) this.effects.trail(cell.split(','), node.k);
  }

  // Plays one drag of a solution cell by cell, starting from `game`. Calls then() when the hole has arrived.
  run(game, {h, d: steps}, then) {
    this.stop();
    this.game = new Game(game.b);
    this.sync();
    const group = this.game.group(h),
      pace = Math.min(65, 620 / steps.length);
    let i = 0;
    play('tap');
    this.timer = setInterval(() => {
      if (i < steps.length && !this.game.b.holes[h].gone && this.game.step(h, ...steps[i++])) return this.sync();
      this.stop();
      this.game.serve(group);
      this.sync();
      play('drop');
      this.celebrate();
      then();
    }, pace);
  }

  stop() {
    clearInterval(this.timer);
  }

  // If the board is clear, waits for the last cat to land and shows the win.
  celebrate(then = () => {}) {
    if (this.game.left) return;
    const game = this.game;
    setTimeout(() => {
      if (this.game !== game || !this.svg.isConnected) return;
      this.effects.win();
      then();
    }, this.effects.remaining() + 350);
  }

  afterMove() {
    this.sync();
    if (this.game.lost) {
      this.over = true;
      this.stopClock();
      return this.done('lost');
    }
    if (this.game.left) return this.done('moved');
    this.over = true;
    this.stopClock();
    this.celebrate(() => this.done('won'));
  }

  // Pieces with a countdown only start to count after the first move.
  startClock() {
    if (this.clock || !hooks('ticks').some(ticks => ticks(this.game.b))) return;
    this.clock = setInterval(() => {
      if (this.over || !this.svg.isConnected) return this.stopClock();
      if (
        hooks('tick')
          .map(tick => tick(this.game))
          .some(Boolean)
      ) {
        this.over = true;
        this.done('lost');
      }
      this.sync();
    }, 1000);
  }

  stopClock() {
    clearInterval(this.clock);
    this.clock = null;
  }

  // The next tap on the board uses this booster. used() is called when it hit something.
  aim(booster, used) {
    this.booster = booster && {name: booster, used};
  }

  // Where a pointer event is on the board, as fractional [row, column].
  cellAt(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.svg.getScreenCTM().inverse());
    return [p.y / CELL, p.x / CELL];
  }

  listen() {
    let held = null;
    this.svg.addEventListener('pointerdown', e => {
      if (this.over) return;
      const [r, c] = this.cellAt(e).map(Math.floor);
      if (this.booster) return this.useBooster(r, c);
      const i = this.game.holeAt(r, c);
      if (i < 0) return;
      e.preventDefault();
      this.svg.setPointerCapture(e.pointerId);
      const {el} = this.nodes.get('h' + i);
      if (this.game.stuck(i)) return shake(el);
      const h = this.game.b.holes[i];
      held = {i, group: this.game.group(i), r: r - h.r, c: c - h.c, moved: false};
      el.classList.add('held');
      play('tap');
    });
    this.svg.addEventListener('pointermove', e => {
      if (!held || this.over) return;
      if (this.follow(held, this.cellAt(e))) {
        held.moved = true;
        this.startClock();
      }
    });
    const drop = () => {
      if (!held) return;
      this.nodes.get('h' + held.i)?.el.classList.remove('held');
      play('drop');
      if (held.moved) {
        this.game.serve(held.group);
        this.afterMove();
      }
      held = null;
    };
    this.svg.addEventListener('pointerup', drop);
    this.svg.addEventListener('pointercancel', drop);
  }

  // Moves the held hole towards the pointer, a cell at a time, along the longer way first. True if it moved.
  follow(held, [r, c]) {
    const h = this.game.b.holes[held.i];
    let moved = false;
    // The limit only matters if the pointer jumps right across the board between two events.
    for (let n = 0; n < 12 && !h.gone; n++) {
      const dy = r - 0.5 - (h.r + held.r),
        dx = c - 0.5 - (h.c + held.c),
        ways = [];
      // A little more than half a cell, so that a hole does not flicker between two places.
      if (Math.abs(dy) > 0.55) ways.push([Math.abs(dy), Math.sign(dy), 0]);
      if (Math.abs(dx) > 0.55) ways.push([Math.abs(dx), 0, Math.sign(dx)]);
      if (!ways.sort((a, b) => b[0] - a[0]).some(([, y, x]) => this.game.step(held.i, y, x))) break;
      moved = true;
      this.sync();
    }
    return moved;
  }

  useBooster(r, c) {
    const {name, used} = this.booster;
    if (!this.game.use(name, r, c)) return;
    this.booster = null;
    this.afterMove();
    used?.();
  }

  // Draws the way of the next drag over the board: a list of [row, column] points, or nothing to remove it.
  arrow(points) {
    if (!points) {
      this.arrowLayer.innerHTML = '';
      return;
    }
    const d = 'M' + points.map(p => `${p[1] * CELL} ${p[0] * CELL}`).join('L'),
      head = `${this.id}m`;
    const line = (colour, width, rest = '') =>
      `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"${rest}/>`;
    this.arrowLayer.innerHTML =
      `<defs><marker id="${head}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.200" markerHeight="3.200" orient="auto"><path d="M1 0 10 5 1 10Z" fill="#fff" stroke="#123" stroke-width="1"/></marker></defs>` +
      line('#12303f', 19) +
      line('#fff', 11, ` marker-end="url(#${head})"`) +
      `<circle cx="${points[0][1] * CELL}" cy="${points[0][0] * CELL}" r="15" fill="#fff" stroke="#12303f" stroke-width="5"/>`;
  }
}

function shake(el) {
  el.classList.remove('no');
  el.getBoundingClientRect(); // makes the browser notice the removal, so that the animation starts again
  el.classList.add('no');
}
