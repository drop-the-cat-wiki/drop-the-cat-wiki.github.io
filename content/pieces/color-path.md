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

- The colour of the **hole** counts. A hole of another colour cannot step onto a path, so it stops before it.
- A hole of the path's colour moves over the path as over any floor, and it swallows cats of its own colour as usual.
- Cats can stand on a path. On [[level 350]] three colours of path are used (pink, blue and yellow), and cats stand on two of them.
- For a [[star|starry hole]] only its colour counts. A starry purple hole moves over a purple path. This first happens on [[level 352]].

- [[sand|Sand]] cannot move onto a path of any colour.
- A [[layer|layered hole]] can use the path of its first, inner colour. That does not change when the next layer opens.
- A [[hidden-hole]] can use the path of the colour it really has, even while it is grey.

## Tips

:::tip
See which holes a path shuts out. They need another way round, so keep that way clear.
:::
