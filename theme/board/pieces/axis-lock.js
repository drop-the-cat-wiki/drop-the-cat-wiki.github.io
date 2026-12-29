// A fish bone on a hole or a sand block: it can only be dragged along the bone.
// hole.axis: 'v' (up and down) or 'h' (left and right). A number on it: see count-axis-lock.js.
import {number} from '../draw/shapes.js';

const badge = (x, y, n) =>
  `<circle cx="${x}" cy="${y}" r="21" fill="#f6dcb4" stroke="#5a3a34" stroke-width="4"/>${number(x, y + 10, n, 30).replace('class="num"', 'class="num" style="fill:#1d1210;stroke:none"')}`;

function bone(h, {row, column, onRow, onColumn, centre, full}) {
  const upright = h.axis === 'v',
    line = upright ? column : row,
    cells = line.to - line.from;
  const length = cells > 1 ? 170 : 92,
    end = length / 2,
    count = Math.max(2, Math.round((length - 58) / 19));
  const ribs = Array.from(
    {length: count},
    (_, i) => `M-10 ${(-end + 32 + ((i + 0.5) * (length - 62)) / count).toFixed(1)}H10`,
  ).join('');
  const spine = `M0 ${-end + 26}V${end - 24}`;
  const ends = `M0 ${-end}Q4 ${-end} 18 ${-end + 17} 22 ${-end + 28} 12 ${-end + 29}H-12Q-22 ${-end + 28}-18 ${-end + 17}-4 ${-end} 0 ${-end}ZM0 ${end - 28}Q8 ${end - 28} 14 ${end - 33} 22 ${end - 24} 16 ${end - 15} 6 ${end} 0 ${end}T-16 ${end - 15}Q-22 ${end - 24}-14 ${end - 33}-8 ${end - 28} 0 ${end - 28}Z`;
  const [x, y] = full ? centre : upright ? onColumn : onRow;
  return `<g transform="translate(${x} ${y}) rotate(${upright ? 0 : -90})" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="${spine}${ribs}" stroke="#5a3a34" stroke-width="13"/><path d="${ends}" stroke="#5a3a34" stroke-width="5"/><path d="${spine}${ribs}" stroke="#fff8ea" stroke-width="8"/><path d="${ends}" fill="#fff8ea"/><circle cx="5" cy="${-end + 16}" r="3" fill="#3a2420"/><path d="M0 ${end - 17}v8M-8 ${end - 19}l-3 5M8 ${end - 19}l3 5" stroke="#c9b48f" stroke-width="2.500"/></g>${h.turns ? badge(x, y, h.turns) : ''}`;
}

export default {
  name: 'axis-lock',
  applies: h => !!h.axis,
  blocksMove: (h, dr, dc) => (h.axis === 'v' && dc !== 0) || (h.axis === 'h' && dr !== 0),
  over: (h, layout) => (h.axis ? bone(h, layout) : ''),
  words: {
    hole: {
      axis(h, [way]) {
        h.axis = way;
      },
    },
  },
};
