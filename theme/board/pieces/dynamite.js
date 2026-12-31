// Dynamite on a hole. Each time another hole is full its number goes down by one, and at zero the level is lost.
// hole.dynamite: how many other holes set it off.
import {number} from '../draw/shapes.js';

const armed = game => game.allHoles.filter(h => h.dynamite !== undefined && !h.gone);
const stick = x =>
  `<rect x="${x - 9}" y="-34" width="18" height="80" rx="5" fill="#e52c33" stroke="#7d1420" stroke-width="3"/><rect x="${x - 5}" y="-30" width="5" height="70" rx="2" fill="#ff8f96"/>`;
const STICKS =
  '<path d="M-17-34Q-20-46-8-44M0-34Q-2-48 9-46M17-34Q17-44 25-41" fill="none" stroke="#a4643a" stroke-width="4" stroke-linecap="round"/>' +
  [-17, 0, 17].map(stick).join('') +
  '<rect x="-28" y="-13" width="56" height="45" rx="7" fill="#4c4c4c" stroke="#262626" stroke-width="3"/><rect x="-17" y="-6" width="34" height="31" rx="4" fill="#c3c3c3"/>';

export default {
  name: 'dynamite',
  applies: h => h.dynamite !== undefined,
  holeFilled(game) {
    // It goes off at once, even if its own hole would be full a moment later in the same drag.
    for (const h of armed(game)) if (--h.dynamite <= 0) h.blown = true;
  },
  lost: game => game.allHoles.some(h => h.blown),
  over(h, {centre: [x, y]}) {
    if (h.dynamite === undefined) return '';
    const digits = number(0, 21, Math.max(0, h.dynamite), 32).replace('class="num"', 'class="num" style="fill:#04ff00"');
    return `<g transform="translate(${x} ${y})">${STICKS}${digits}</g>`;
  },
  words: {
    hole: {
      dynamite(h, [n]) {
        h.dynamite = +n;
      },
    },
  },
};
