// Star blocks on the floor, all of one colour, that a rocket of that colour clears. A cat that holds a rocket is a
// Rocat: when it falls into a hole, its rocket flies and takes one rocket's worth off every block group of its colour.
// hole.rocket: {key: colour, n: rockets left}. cat.rocket: the colour of the rocket it holds.
import {perCell} from '../draw/shapes.js';

// Measured in a screenshot of level 750: an orange frame, the colour inside, and a white star.
const FILL = {r: '#f0463c', b: '#2f80ed', g: '#6cc52a'},
  LINE = {r: '#8c1d18', b: '#1b4b8c', g: '#3d7a12'};

function block(k) {
  return (
    '<rect x="6" y="6" width="88" height="88" rx="14" fill="#f6a33a" stroke="#a8581a" stroke-width="5"/>' +
    `<rect x="18" y="18" width="64" height="64" rx="8" fill="${FILL[k]}" stroke="${LINE[k]}" stroke-width="3"/>` +
    `<path d="M50.0 24.0L56.5 41.1L74.7 42.0L60.5 53.4L65.3 71.0L50.0 61.0L34.7 71.0L39.5 53.4L25.3 42.0L43.5 41.1Z" fill="#fff" stroke="#f5c542" stroke-width="3" stroke-linejoin="round"/>`
  );
}

// A rocket standing on the cat's shoulder, its colour on the body.
function rocket(k) {
  return (
    `<g transform="translate(66 46) rotate(28)" stroke="${LINE[k]}" stroke-width="3" stroke-linejoin="round">` +
    '<path d="M-10 6V-14Q0-30 10-14V6Z" fill="#fff"/>' +
    `<rect x="-10" y="-2" width="20" height="8" fill="${FILL[k]}"/>` +
    '<path d="M-10 0L-18 10H-10ZM10 0L18 10H10Z" fill="#ffd23f"/>' +
    '<path d="M-6 6h12v6h-12Z" fill="#888"/>' +
    '<path d="M-10-14Q0-30 10-14Z" fill="#ffd23f"/></g>'
  );
}

export default {
  name: 'rocat',
  applies: h => !!h.rocket,
  // The blocks stand on the floor like sand: nothing moves over them, and they do not move.
  prepare(game) {
    for (const h of game.b.holes) if (h.rocket) h.sand = true;
  },
  holds: h => h.rocket?.n > 0,
  catTaken(game, cat) {
    if (cat.rocket)
      for (const h of game.b.holes) if (h.rocket?.key === cat.rocket && h.rocket.n > 0 && !--h.rocket.n) h.gone = true;
  },
  cover: (h, id) => (h.rocket ? perCell(h.cells, block(h.rocket.key)) : ''),
  held: q => (q.rocket ? rocket(q.rocket) : ''),
  tile: {char: '&', make: () => ({sand: true, rocket: {key: 'r', n: 1}})},
  words: {
    hole: {
      rocket(h, [key, n]) {
        h.sand = true;
        h.rocket = {key, n: +n};
      },
    },
    cat: {
      rocket(q, [k]) {
        q.rocket = k;
      },
    },
  },
};
