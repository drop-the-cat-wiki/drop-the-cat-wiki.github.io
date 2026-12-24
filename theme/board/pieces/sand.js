// A block that can be dragged about but takes no cats.
// hole.sand: true. Ropes and scratchers set it too, because they take no cats either.
import {outline, ring, perCell} from '../draw/shapes.js';

const GRAINS =
  '<path d="M12 34Q34 22 56 32T100 28V52Q76 62 50 52T0 58V40Z" fill="#d9c79f" opacity=".5"/><circle cx="26" cy="30" r="3" fill="#f659e8"/><circle cx="70" cy="66" r="3" fill="#7eeaf5"/><circle cx="58" cy="22" r="2.500" fill="#fff"/><circle cx="34" cy="76" r="2.500" fill="#b9a68a"/><circle cx="80" cy="42" r="2" fill="#fff"/>';

export default {
  name: 'sand',
  applies: h => !!h.sand && !h.rope && !h.hands,
  ground(h, id) {
    if (!h.sand) return '';
    const inner = outline(h.cells, -14.5, 1, 12);
    return (
      ring(h.cells, 0, '#6b5540') +
      ring(h.cells, 3.4, '#efeae0') +
      ring(h.cells, 7.6, '#d7cfbf') +
      ring(h.cells, 11.6, '#a99679') +
      `<path d="${inner}" fill="#e6dcc5"/><clipPath id="c${id}"><path d="${inner}"/></clipPath><g clip-path="url(#c${id})">${perCell(h.cells, GRAINS)}</g>`
    );
  },
  tile: {char: '~', make: () => ({sand: true})},
};
