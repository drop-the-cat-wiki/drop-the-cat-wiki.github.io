// Every piece that can stand on a board, one file each. The file is named after the piece's page in content/pieces/.
//
// To add a piece: write its file, add it to PIECES, and write its page. Rules, drawing, the map notation, the
// "Levels with it" lists and the build's checks all follow from the file. A piece has a `name` and any of these:
//
//   Finding it
//     applies(hole)              is this hole such a piece? Enough for pieces that are a kind of hole
//     on(board)                  is the piece on this board? For all others
//   Rules (game.js)
//     prepare(game)              once, on the game's own copy of the board
//     holds(hole)                true while the hole cannot be dragged
//     blocksMove(hole, dr, dc)   true if it cannot go that way
//     bars(board, hole, r, c)   true if the hole may not go onto this cell of the floor
//     shut(hole)                 true while the hole takes no cat at all, so that every cat is in its way
//     keeps(cat)                 true while no hole can take this cat
//     refuses(hole, y, x, side)  true if no cat gets into cell y, x from that side
//     partners(board, i)         holes that move along with hole i
//     catTaken(game, cat)        a cat fell into any hole
//     hidden(hole)               how many cats it hides, which are not on the board yet
//     refill(hole)               a hole is full; true if it stays open for more
//     holeClosed(game, j)        a hole closed
//     holeFilled(game)           a hole closed, or one of its layers is full
//     lost(game)                 true if the player has lost, asked after each drag
//     tick(game)                 once a second while playing; true if the player has lost
//     ticks(board)               true if there is anything to count down
//   Drawing (draw/)
//     cover(hole, id)            the whole picture of a hole that looks nothing like one
//     ground(hole, id)           in place of the hole's inside and its number
//     rim(hole)                  ink of a second ring around the hole
//     inside(hole, layout)       on the ground, below the number
//     over(hole, layout)         on top of everything
//     held(cat)                  what a cat carries, also in a box
//     face(cat)                  the cat's picture, if not its colour's own (true for a hidden one); the first that gives one
//     onCat(cat)                 anything else on a cat that stands on the floor
//     margins(board, margins)    make room outside the board: {left, right, top, bottom}
//     floor(board)               on the floor, under everything else
//     extras(board, {cat})       more things to draw: [[key, svg, x, y], ...]; cat(q) draws a cat
//   Boxes of waiting cats
//     isBox(box)                 is it this kind of box?
//     doors(box), entry(box, door), alwaysOpen     where cats jump to, from which side, and if they also do unasked
//     drawBox(box, {cat, held}), offset(box)       the picture, and how many cells it stands off its own cell
//   Boards written as a map (map.js)
//     tile: {char, make()}       a letter of its own for the map
//     words: {hole, cat, line}   what the `set` lines understand
//
// The order is the order of drawing.
import colorPath from './color-path.js';
import barricade from './barricade.js';
import layer from './layer.js';
import star from './star.js';
import sand from './sand.js';
import sandcastle from './sandcastle.js';
import rope from './rope.js';
import scratcher from './scratcher.js';
import iceHole from './ice-hole.js';
import dynamite from './dynamite.js';
import hiddenHole from './hidden-hole.js';
import axisLock from './axis-lock.js';
import countAxisLock from './count-axis-lock.js';
import catGate from './cat-gate.js';
import keyAndLock from './key-and-lock.js';
import combined from './combined.js';
import box from './box.js';
import catTower from './cat-tower.js';
import angryCat from './angry-cat.js';
import extraTimeCat from './extra-time-cat.js';
import frozenCat from './frozen-cat.js';
import rocat from './rocat.js';
import hiddenCat from './hidden-cat.js';
import carrier from './carrier.js';
import lockdown from './lockdown.js';
import cheese from './cheese-and-mouse.js';

export const PIECES = [
  colorPath,
  barricade,
  layer,
  star,
  sand,
  sandcastle,
  rope,
  scratcher,
  iceHole,
  dynamite,
  hiddenHole,
  axisLock,
  countAxisLock,
  catGate,
  keyAndLock,
  combined,
  box,
  catTower,
  angryCat,
  extraTimeCat,
  frozenCat,
  rocat,
  hiddenCat,
  carrier,
  lockdown,
  cheese,
];

const found = new Map();
// All pieces' functions of that name. Kept, because the solver asks millions of times.
export function hooks(name) {
  if (!found.has(name))
    found.set(
      name,
      PIECES.filter(p => p[name]).map(p => p[name]),
    );
  return found.get(name);
}
export const boxKind = b => PIECES.find(p => p.isBox?.(b));
export const piecesOn = board =>
  PIECES.filter(p => (p.on ? p.on(board) : board.holes.some(h => p.applies(h)))).map(p => p.name);
