// A tower on the board with cats queueing on it. They jump into a matching hole on any side, also without a drag.
// box: {r, c, tower: true, queue}. Nothing can move onto its cell. The queue is that of box.js.
import {SIDES} from '../constants.js';
import {number} from '../draw/shapes.js';
import {picture, star, UNKNOWN} from '../draw/sprites.js';

const POST =
  '<path d="M9 86H90V97Q90 103 84 103H15Q9 103 9 97Z" fill="#e89c9c" stroke="#cf8583" stroke-width="2"/><rect x="8" y="8" width="84" height="80" rx="8" fill="#ffc3c1"/><path d="M2 9H12V70Q12 80 22 80H78Q88 80 88 70V9H98V74Q98 92 80 92H20Q2 92 2 74Z" fill="#cdb594" stroke="#8a7155" stroke-width="3.500" stroke-linejoin="round"/>';

export default {
  name: 'cat-tower',
  on: board => board.boxes.some(b => b.tower),
  prepare(game) {
    for (const b of game.b.boxes) if (b.tower) game.wall.add(b.r + ',' + b.c);
  },
  isBox: b => !!b.tower,
  doors: b => Object.values(SIDES).map(([dr, dc]) => [b.r + dr, b.c + dc]),
  entry: (b, door) => Object.keys(SIDES).find(s => SIDES[s][0] === b.r - door[0] && SIDES[s][1] === b.c - door[1]),
  alwaysOpen: true,
  offset: () => [0, 0],
  drawBox(b, {held}) {
    const [front] = b.queue;
    if (!front) return POST;
    const cat = front.k
      ? picture('lying-' + front.k[0], -30) +
        (front.k[1] ? star(76, 2, 0.9) : '') +
        `<g transform="translate(4 -21) scale(.92)">${held(front)}</g>`
      : `<g transform="translate(9 -14) scale(.82)">${UNKNOWN}</g>`;
    return POST + cat + number(49, 103, b.queue.length, 44);
  },
  words: {
    line: {
      tower(board, where, cats, {place, queue}) {
        const [r, c] = place(where);
        board.boxes.push({r, c, tower: true, queue: queue(cats)});
      },
    },
  },
};
