// A cat with a stopwatch. Dropping it adds seconds to the level's timer, which the boards here do not have.
// cat.clock: the seconds, one of 5, 10, 15, 20, 25 and 30.
import {picture} from '../draw/sprites.js';

export default {
  name: 'extra-time-cat',
  on: board => board.cats.some(q => q.clock) || board.boxes.some(b => b.queue.some(q => q.clock)),
  held: q => (q.clock ? picture('clock-' + q.clock) : ''),
  words: {
    cat: {
      clock(q, [seconds]) {
        q.clock = +seconds;
      },
    },
  },
};
