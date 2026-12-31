// A scratching board. It cannot be moved, and is gone once enough cats with a paw have been taken.
// hole.hands: how many it still needs. cat.key: 'hand' marks such a cat.
// hole.under: {cats, holes} hidden below it, which join the board when it breaks.
import {outline, number, perCell} from '../draw/shapes.js';

const WAVES =
  '<path d="M22 32Q36 20 50 32T78 32M22 52Q36 40 50 52T78 52M22 72Q36 60 50 72T78 72" fill="none" stroke="#7d6449" stroke-width="5" stroke-linecap="round"/>';
const PAW =
  '<g transform="translate(20 70) rotate(-18)" stroke="#4d3826" stroke-width="4" stroke-linejoin="round"><path d="M-10-6H10L12 28H-12Z" fill="#fff8ea"/><path d="M-17-18Q-18-34-8-32 0-42 8-32 18-34 17-18 16-4 0-4-16-4-17-18Z" fill="#8a6a4c"/><circle cy="-15" r="5.500" fill="#ffb3b8" stroke="none"/><path d="M-9-25h.1M0-28h.1M9-25h.1" stroke="#ffb3b8" stroke-width="6" stroke-linecap="round"/></g>';

export default {
  name: 'scratcher',
  applies: h => h.hands > 0,
  prepare(game) {
    for (const h of game.b.holes) if (h.hands) h.sand = true;
  },
  holds: h => h.hands > 0,
  hidden: h => h.under?.cats.length ?? 0,
  catTaken(game, cat) {
    if (cat.key !== 'hand') return;
    // A paw goes to one block. With several, the game draws one of them; here it is the first, or the last if board.paws says so.
    const blocks = game.b.holes.filter(h => h.hands > 0),
      h = blocks.at(game.b.paws === 'last' ? -1 : 0);
    if (!h || --h.hands) return;
    h.gone = true;
    if (!h.under) return;
    game.b.cats.push(...h.under.cats);
    game.b.holes.push(...h.under.holes.map(q => ({layers: [], ...q})));
    delete h.under;
  },
  cover(h, id, {centre: [x, y]}) {
    if (!h.hands) return '';
    return (
      `<path d="${outline(h.cells, -5, 13)}" fill="#a58d70" stroke="#4d3826" stroke-width="5"/>` +
      `<path d="${outline(h.cells, -14, 8)}" fill="none" stroke="#6d553e" stroke-width="4"/>` +
      perCell(h.cells, WAVES) +
      number(x, y + 17, h.hands, 50, '#4d3826')
    );
  },
  held: q => (q.key === 'hand' ? PAW : ''),
  tile: {char: '%', make: () => ({hands: 1})},
  words: {
    hole: {
      hands(h, [n]) {
        h.hands = +n;
      },
    },
  },
};
