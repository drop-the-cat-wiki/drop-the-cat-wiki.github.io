// The boosters that change the board. The key is the name of the booster's page in content/boosters/.
//   aim               what the player is told to tap
//   use(game, r, c)   returns false if the cell is no target
// To add one: add it here, then set `tool: <key>` in the demo on its page.
export const BOOSTERS = {
  balloon: {
    aim: 'Now tap the cat you want to take away.',
    use(game, r, c) {
      const cat = game.catAt(r, c);
      if (!cat) return false;
      cat.gone = true;
      const j = game.b.holes.findIndex(h => !h.gone && !h.sand && h.k === cat.k);
      if (j >= 0) game.took(j, cat);
      return true;
    },
  },
  churu: {
    aim: 'Now tap the hole you want to take away.',
    use(game, r, c) {
      const j = game.holeAt(r, c),
        h = game.b.holes[j];
      if (!h || h.sand) return false;
      for (const cat of game.b.cats)
        if (!cat.gone && cat.k === h.k && h.need > 0) {
          cat.gone = true;
          h.need--;
        }
      game.close(j);
      return true;
    },
  },
  rocket: {
    aim: 'Now tap the tile you want to knock off.',
    use(game, r, c) {
      const j = game.holeAt(r, c),
        h = game.b.holes[j];
      if (!h || h.sand) return false;
      h.cells = h.cells.filter(([y, x]) => y + h.r !== r || x + h.c !== c);
      const cat = game.b.cats.find(q => !q.gone && q.k === h.k);
      if (cat) {
        cat.gone = true;
        game.took(j, cat);
      }
      return true;
    },
  },
};
