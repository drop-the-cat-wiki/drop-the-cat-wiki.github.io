// Pictures cut from the game by tools/make_sprites.py and tools/make_poses.py, in images/cats/.
// Each one shows a cell and a tenth of a cell around it.
export const picture = (name, y = 0) =>
  `<image href="img/cats/${name}.webp" x="-10" y="${y - 10}" width="120" height="120"/>`;

export const star = (x, y, scale) =>
  `<g transform="translate(${x} ${y}) scale(${scale}) translate(-73.500 -13)">${picture('star')}</g>`;
export const stars = (x, y) => star(x - 17, y - 26, 0.85) + star(x + 18, y - 23, 0.5) + star(x + 5, y + 10, 0.78);

// A cat whose colour nobody has seen yet.
export const UNKNOWN =
  '<path d="M20 93C11 72 12 48 19 34L18 9 39 21Q50 18 61 21L82 9 81 34C88 48 89 72 80 93Q50 100 20 93Z" fill="#b9a68f" stroke="#6b5540" stroke-width="4.500" stroke-linejoin="round"/><text x="50" y="72" font-size="46" class="num" stroke="#6b5540">?</text>';
