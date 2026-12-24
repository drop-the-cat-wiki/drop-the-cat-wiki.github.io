// A cat with a countdown. The level is lost if it is still there when the time is up.
// cat.angry: seconds left.
import {number} from '../draw/shapes.js';

const FLAME =
  '<path d="M8 62C-4 30 12 22 20 6 26 12 27 16 27 20 32 8 44 2 46-20 62-8 66 0 66 12 70 10 72 6 72 0 88 14 100 34 92 62Z" fill="#ff7a2a" opacity=".5"/><path d="M30 34C32 18 44 14 48 0 58 10 68 18 68 34Z" fill="#ffd34a" opacity=".55"/>';
const CROSS =
  '<g transform="translate(77 27) scale(.8)" fill="none" stroke-linecap="round"><g stroke="#fff" stroke-width="10"><path d="M-5-16V-5H-16M5-16V-5H16M-5 16V5H-16M5 16V5H16"/></g><path d="M-5-16V-5H-16M5-16V-5H16M-5 16V5H-16M5 16V5H16" stroke="#f2394b" stroke-width="5"/></g>';
const waiting = board => board.cats.filter(q => q.angry && !q.gone);

export default {
  name: 'angry-cat',
  on: board => board.cats.some(q => q.angry),
  ticks: board => waiting(board).length > 0,
  tick(game) {
    let lost = false;
    for (const q of waiting(game.b)) if (--q.angry <= 0) lost = true;
    return lost;
  },
  onCat: q => (q.angry ? FLAME + CROSS + number(50, 80, q.angry, 52, '#7a2a2c') : ''),
  words: {
    cat: {
      angry(q, [seconds]) {
        q.angry = +seconds;
      },
    },
  },
};
