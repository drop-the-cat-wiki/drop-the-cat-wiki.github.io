// A hole under the hole: when the top one is full, the next colour opens.
// hole.layers: [{k, need}, ...] from the top down. Without `need` a layer takes one cat for each cell.
import {inkOf, isMouse} from '../constants.js';

export default {
  name: 'layer',
  applies: h => h.layers?.length > (isMouse(h.k) ? 1 : 0),
  refill(h) {
    const next = h.layers.shift();
    if (!next) return false;
    h.k = next.k;
    h.need = next.need ?? h.cells.length;
    return true;
  },
  rim: h => h.layers[0] && inkOf(h.layers[0].k),
  words: {
    hole: {
      layer(h, [k, need]) {
        (h.layers ??= []).push(need ? {k, need: +need} : {k});
      },
    },
  },
};
