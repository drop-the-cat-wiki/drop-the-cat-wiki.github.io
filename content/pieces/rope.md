---
title: Rope
level: 300
common: true
summary: A rope over striped floor. Nothing passes until scissors of its colour cut it.
says: Collect scissors to cut the rope.
also: [scissors, cut, stripes, striped floor, barrier, ribbon]
art: {map: "...\n===\n.w.", set: ["hole 1,0 rope y 1", "cat 2,1 scissors y"]}
picture: rope
picture_text: Level 300 has a silver and a gold rope. The black cat holds the silver scissors, the white cat the gold ones.
facts: {Kind: Obstacle, Moves: "No"}
demo:
  text: The red cat is behind the rope. Take the cat with the gold scissors first.
  map: |
    B.b.
    ..R.
    ====
    .r..
  set: ["hole 0,0 need 1", "hole 1,2 need 1", "hole 2,0 rope y 1", "cat 0,2 scissors y"]
---
A **rope** hangs over a strip of yellow and brown striped floor. As long as it is there, no [[hole]] can move onto the stripes.

## How it works

- Some cats hold **scissors**. When you take one of them, the rope of the same colour as the scissors is cut, and its stripes become ordinary floor.
- The colour of the **scissors** counts, not the colour of the cat. On level 300 a white cat holds the gold scissors.
- A rope can have several strands. Each pair of scissors cuts one, and the floor is free when the last is gone. [[level 301]] is the first with three.
- Two ropes can have different colours. Each needs its own scissors.
- A cat with scissors is an ordinary cat otherwise. A hole of its own colour swallows it.

## Tips

:::tip
Look for the scissors before anything else, and see which hole can reach that cat. Everything behind the rope has to wait for it.
:::

- Count the scissors you can see. If there are fewer than strands, the rest are with cats in a [[box]].

- Nothing hides under a rope. Up to level 4000 there is no hole below one, and a cat only on [[level 2417]], so when the cats do not add up, look in the boxes and under the scratchers.
