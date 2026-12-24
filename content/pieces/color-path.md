---
title: Color Path
level: 350
common: true
summary: Coloured squares on the floor. Only a hole of the same colour can move onto them.
says: Only holes of the same color can pass through.
also: [colour path, coloured floor, colored tiles, coloured squares]
art: {map: "YY.\nY..\n..b", set: ["path y 0,0 0,1 1,0", "path b 1,1 1,2 2,1 2,2"]}
picture: color-path
picture_text: Level 350 has a pink, a blue and a yellow path.
facts: {Kind: Floor, Moves: "No"}
demo:
  text: Each hole can only get through on the path of its own colour.
  map: |
    Y..B
    ....
    .##.
    b..y
  set: ["path b 2,0", "path y 2,3"]
---
A **path** is one or more squares of the floor in a bright colour. A [[hole|hole]] of that colour moves over them as over any floor. For all other holes they are a wall.

## How it works

- The colour of the **hole** counts. If any part of a hole would touch a path of another colour, it stops.
- The squares keep their colour. A path is still there after a hole has crossed it.
- Cats can stand on a path. On level 350 a pink cat stands on the pink one and a yellow cat on the yellow one, and the hole of that colour takes them as usual.
- For a [[star|starry hole]] only its colour counts. A starry purple hole moves over a purple path. This first happens on level 352.

:::unknown
How [[sand]] and a [[layer|layered hole]] behave on a path.
:::

## Tips

:::tip
See which holes a path shuts out. They need another way round, so keep that way clear.
:::
