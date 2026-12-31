---
title: Scratcher
level: 200
common: true
summary: A woven block that breaks when enough cats holding a paw are gone.
says: Break scratcher by collecting hands.
also: [scratching post, hand, paw, brown block, woven]
art: {map: "%%\n%.", set: ["hole 0,0 hands 4"]}
picture: scratcher
picture_text: Four cats hold a paw, and the block says 4.
facts: {Kind: Obstacle, Moves: "No"}
demo:
  text: The purple cat is walled in. Take both cats that hold a paw, and the block breaks.
  map: |
    PP.p
    #%.p
    u%.U
  set: ["hole 1,1 hands 2", "cat 0,3 key hand", "cat 1,3 key hand"]
---
A **scratcher** is a brown woven block with a white number. Some cats hold a small striped paw. Each of those you take brings the block closer to breaking.

## How it works

- The number is how many cats **with a paw** still have to go. Other cats do not count.
- A cat with a paw is an ordinary cat otherwise. A [[hole]] of its own colour swallows it.
- **Cats can hide under the block.** On level 200 the two holes need four cats each, but only three of each colour are in sight.
- **A whole hole can hide there too.** When the block on level 200 broke, a hole of a third colour lay under it, along with its two cats. So can [[sand]], which stays on the board when the block is gone.
- **What lies under the block waits there.** The clock of an [[angry-cat]] stands still, but the numbers on ice, dynamite, hidden holes and frozen cats go on counting.
- If there are several blocks, each paw goes to one of them, by chance. Up to level 5000 that is so on levels 369, 1506, 1618 and 3333. Do not rely on one block breaking before the other.

## Tips

:::tip
Take the cats with a paw first, and keep room next to the block. What was hiding under it still needs a way out.
:::

- Compare the cats you see with the numbers on the holes. The missing ones are under the block or in a [[box]].
