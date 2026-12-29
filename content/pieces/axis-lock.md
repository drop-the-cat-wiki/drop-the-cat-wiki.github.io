---
title: Axis Lock
level: 15
common: true
summary: A hole with a fishbone on it. It slides along that line and no other way.
says: Holes with arrows move in only one direction.
also: [fishbone, arrow, one direction]
art: {map: "PP", set: ["hole 0,0 axis h"]}
picture: axis-lock
picture_text: The red hole moves up and down, the pink one left and right.
facts: {Kind: Hole, Moves: Along its fishbone}
demo:
  text: The pink hole only goes left and right, the red one only up and down. Which has to go first?
  map: |
    RR...
    .....
    .PPpp
    rr...
  set: ["hole 0,0 axis v", "hole 2,1 axis h"]
---
An **axis lock** is a fishbone lying on a [[hole]]. The hole slides along the line of the bone and no other way.

## How it works

- An upright bone means up and down. A flat bone means left and right.
- "One direction" means one line. The hole can go back and forth as often as you like.
- In every other way it is an ordinary hole.
- From level 179 on, a block of [[sand]] can have a fishbone too.
- A fishbone with a number is a [[count axis lock]]: it holds only for a while.

:::warning
The bone can hide part of the number. A half-covered 3 looks like an 8. The number is never higher than the number of cells, so count those.
:::

## Tips

- A locked hole only reaches the rows or columns it already covers. Cats of its colour anywhere else belong to another hole.
- Two locked holes that cross can block each other. Look for the one whose way is clear already.
