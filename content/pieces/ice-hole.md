---
title: Ice Hole
level: 130
common: true
summary: A frozen hole. The ice breaks when enough other holes are full.
says: Break the ice by filling holes.
also: [frozen, ice, thaw]
art: {map: "RR\nR.", set: ["hole 0,0 ice 4"]}
picture: ice-hole
picture_text: Two more holes have to be filled before this ice breaks.
facts: {Kind: Hole, Moves: Not until the ice breaks}
demo:
  text: The ice says 2. The other hole is white with red under it, so it counts twice.
  map: |
    WWwr
    ..KK
    .wrk
    k...
  set: ["hole 0,0 layer r", "hole 1,2 ice 2"]
---
An **ice hole** is a hole under a block of ice. The ice hides its colour, and it cannot be used yet.

## How it works

- The number on the ice is how many **other holes** still have to be filled. It is not a number of cats.
- Each hole that closes takes one off. Big or small makes no difference.
- In a [[layer|layered hole]] every layer counts. When the inner colour is full, the ice goes down by one, although the hole is still there.
- At zero the ice breaks and an ordinary hole is left, with its colour and its full number.
- There can be a block of [[sand]] under the ice instead of a hole. This first happens on [[level 304]].
- A board can have several. [[level 195]] has three, with 8, 6 and 12 on them.

![The ice counts down, breaks, and a purple hole is left](ice-melting)

## Tips

:::tip
You can work out the hidden colour. Look for cats that have no hole, or more cats than their holes can take. The number on the ice tells you how many other holes it waits for.
:::

- Until then those cats are in the way, so plan the first holes around them.
- Start with the smallest numbers. They break the ice fastest. The inner colour of a [[layer|layered hole]] is as good as a whole hole.
- Ice over a single cat is a different piece. See [[frozen-cat]].
