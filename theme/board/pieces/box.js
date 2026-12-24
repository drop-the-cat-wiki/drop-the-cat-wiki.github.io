// A box at the edge of the board. Its cats jump out one by one when a hole of the right colour stops in front of it.
// box: {r, c, dir, queue}. r and c are the cell in front of it, dir is the side of that cell it stands on.
// queue: [{k, key, cut}, ...] with the front cat first. A cat without k is one nobody has seen yet.
import {SIDES, inkOf} from '../constants.js';
import {number} from '../draw/shapes.js';
import {picture, star, UNKNOWN} from '../draw/sprites.js';

function draw(b, {cat, held}) {
  const [front, second] = b.queue,
    up = b.dir === 'up',
    down = b.dir === 'down',
    top = down ? 4 : -9;
  // Boxes below the board show their cats from behind, all others from the front.
  const show = (q, y) => {
    if (!q) return '';
    const body = !q.k ? UNKNOWN : down ? picture('behind-' + q.k[0], -20) + (q.k[1] ? star(73.5, -7, 1) : '') : cat(q);
    return `<g transform="translate(0 ${y})">${body}</g>`;
  };
  const cats = down
    ? show(front, front?.k ? 0 : -19) +
      show(second, second?.k ? 35 : 16) +
      [front, second].map((q, i) => (q ? `<g transform="translate(0 ${35 * i - 65})">${held(q)}</g>` : '')).join('')
    : show(second, up ? -14 : -30) + show(front, up ? 19 : -8);
  // The side that opens onto the board has no flap.
  const flaps =
    (b.dir === 'right' ? '' : `M6 ${top + 2} -5 ${top - 4}V66L6 74Z`) +
    (b.dir === 'left' ? '' : `M95 ${top + 2} 106 ${top - 4}V66L95 74Z`);
  // A ball of yarn in the colour of the second cat carries the number of cats, unless only one is left.
  const yarn = second && inkOf(second.k || 'w');
  const ball = second
    ? `<path d="M10 110Q2 118-6 110T-30 111" fill="none" stroke="${yarn[1]}" stroke-width="4.500" stroke-linecap="round"/><circle cx="6" cy="87" r="24" fill="${yarn[0]}" stroke="${yarn[1]}" stroke-width="4"/><path d="M-12 78Q6 66 22 74M-14 92Q8 72 27 84M-4 104Q14 86 28 94" fill="none" stroke="${second.k ? yarn[2] : '#dfe9ec'}" stroke-width="4" opacity=".5"/>${number(6, 102, b.queue.length, 42)}`
    : '';
  return `<g stroke="#7a4f12" stroke-width="4" stroke-linejoin="round"><path d="M6 ${top}H95V84H6Z" fill="#8b691b"/><path d="M8 ${top + 2}H93V${top + 24}H8Z" fill="#a57e27" stroke="none"/><path d="${flaps}" fill="#e1af46"/></g>
<svg x="-20" y="-60" width="140" height="146" viewBox="-20 -60 140 146">${cats}</svg>
<g stroke="#7a4f12" stroke-width="4" stroke-linejoin="round"><path d="M6 74H95V96Q95 100 91 100H10Q6 100 6 96Z" fill="${up ? '#c3952f' : '#8b691b'}"/>${up ? '' : '<path d="M8 75H93V88H8Z" fill="#e1af46" stroke-width="3"/>'}</g>
${ball}`;
}

export default {
  name: 'box',
  on: board => board.boxes.some(b => !b.tower),
  isBox: b => !b.tower,
  doors: b => [[b.r, b.c]],
  entry: b => b.dir,
  alwaysOpen: false,
  offset: b => SIDES[b.dir],
  drawBox: draw,
  // Boxes outside the board need more room on their side.
  margins(board, m) {
    const boxes = (board.boxes ?? []).filter(b => !b.tower);
    for (const b of boxes) {
      if (b.dir === 'left' && b.c === 0) m.left = 136;
      if (b.dir === 'right' && b.c === board.w - 1) m.right = 116;
      if (b.dir === 'up' && b.r === 0) m.top = 118;
      if (b.dir === 'down' && b.r === board.h - 1) m.bottom = 124;
    }
    // The yarn hangs out to the left.
    if (boxes.some(b => b.c === 0)) m.left = Math.max(m.left, 60);
  },
  words: {
    line: {
      box(board, where, [dir, ...cats], {place, queue}) {
        const [r, c] = place(where);
        board.boxes.push({r, c, dir, queue: queue(cats)});
      },
    },
  },
};
