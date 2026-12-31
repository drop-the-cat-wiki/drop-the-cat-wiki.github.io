// Shared by the rules and the drawing.

// Colour letters used in all board data. A star after the letter ("r*") marks a starry cat or hole.
export const NAMES = {
  w: 'white',
  k: 'black',
  n: 'dark blue',
  b: 'light blue',
  r: 'red',
  p: 'pink',
  u: 'purple',
  g: 'green',
  y: 'yellow',
  o: 'orange',
};

// Measured in screenshots of the game: [rim, outline, inside at the top, inside at the bottom].
export const INK = {
  w: ['#f9fdff', '#577074', '#91b9c3', '#3d4e52'],
  k: ['#5c6862', '#242f28', '#304b32', '#141f16'],
  n: ['#5354b7', '#282a60', '#404187', '#1d1e44'],
  b: ['#50a5df', '#0c4278', '#1c5893', '#093058'],
  r: ['#f76e74', '#80131c', '#9d2832', '#3d070b'],
  p: ['#ff7ec7', '#771146', '#c1498f', '#5b0d36'],
  u: ['#d589f7', '#50186c', '#8b4bab', '#3c1250'],
  g: ['#bbeb13', '#2f5813', '#599106', '#25460f'],
  y: ['#ffe74a', '#8b5608', '#cf8b03', '#623c06'],
  o: ['#f59b3a', '#6a3210', '#af4703', '#481e05'],
  // Not a colour of cat: the mouse, and the cheese plate that only takes the mouse (level 1000). The outline is the
  // colour by which the reader tells the two.
  m: ['#ffffff', '#4d515a', '#eef0f2', '#c9ced4'],
  // The black mouse and its plate (level 2276).
  M: ['#6b6f78', '#1f2228', '#4a4e57', '#2a2d34'],
};
export const isMouse = k => k === 'm' || k === 'M';
export const inkOf = k => INK[k[0]];

// Side length of one cell in SVG units.
export const CELL = 100;

// [row, column] step towards each side.
export const SIDES = {up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1]};
export const sideOf = (dr, dc) => Object.keys(SIDES).find(s => SIDES[s][0] === dr && SIDES[s][1] === dc);
