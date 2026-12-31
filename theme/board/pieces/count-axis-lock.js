// A fish bone with a number: the hole keeps to the bone's line until the number is 0. Each time another hole is full it
// goes down by one, and at zero the bone is gone. axis-lock.js draws it and holds the hole.
// hole.turns: how many other holes have to be full.
export default {
  name: 'count-axis-lock',
  applies: h => h.turns !== undefined,
  holeFilled(game) {
    for (const h of game.allHoles)
      if (h.turns !== undefined && !h.gone && --h.turns <= 0) {
        delete h.turns;
        delete h.axis;
      }
  },
  words: {
    hole: {
      turns(h, [n]) {
        h.turns = +n;
      },
    },
  },
};
