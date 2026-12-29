---
title: Count Axis Lock
level: 1100
summary: An axis lock with a number. The hole slides along its fishbone only until the count reaches 0.
says: Holes with arrows can only move in one direction until the count reaches 0.
also: [counted fishbone, number on the arrows, arrow with a number]
icon: count-axis-lock
picture: count-axis-lock
picture_text: Level 1100. The pink hole has an upright fishbone with a 1 on it.
facts: {Kind: Hole, Moves: Along its fishbone until the count is 0}
demo:
  text: The pink hole only goes left and right until the red hole is full. Then it can go down to its other cat.
  map: |
    PP..p
    .....
    R.r.p
  set: ["hole 0,0 axis h", "hole 0,0 turns 1", "hole 2,0 need 1"]
---
A **Count Axis Lock** is an [[axis lock]] with a number on its fishbone. We first met it on level 1100.

## How it works

- While the number is there, the hole slides only along the line of the bone.
- Each time another [[hole]] is full, the number goes down by one. A single cat falling in does not change it.
- At 0 the fishbone is gone and the hole moves any way, like other holes.
- On level 1100 the pink hole starts with a 1. Filling the purple hole set it free.

:::unknown
Whether each layer of a [[layer|layered hole]] counts by itself.
:::
