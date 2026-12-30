---
title: Star
level: 110
common: true
summary: Star cats fall only into starry holes. Plain holes of the same colour cannot take them.
says: Star cats only fall into starry holes
also: [starry hole, star cat, stars]
art: {map: "g", set: ["cat 0,0 star"]}
picture: star
picture_text: Star cats and plain cats of the same green.
facts: {Kind: Cat and hole, Moves: The hole does}
demo:
  text: Two green holes, but only one of them has stars. Which cats go where?
  map: |
    GG..
    g.g.
    g.g.
    ..GG
  set: ["hole 0,0 star", "cat 1,0 star", "cat 2,0 star"]
---
A **star cat** has a small light-blue star on its ear. A **starry hole** has the same stars drifting inside. They belong together.

## How it works

- A star cat falls only into a starry hole of its own colour.
- To a plain hole it is an obstacle, even if the colours match.
- It is the same the other way round: a plain cat never falls into a starry hole.
- The number on a starry hole counts star cats only.
- A star cat at the front of a [[box]] stays there when a plain hole of its colour stops in front of the box, and nothing happens. Only a starry hole takes it (seen on [[level 172]]).

## With other pieces

- Star cats can wait in a [[box]] or on a [[cat-tower]]. If a starry hole needs more star cats than you see, look there.

:::tip
Treat the starry version as a colour of its own. And check the ears before you plan a path: the star is easy to miss, most of all in a box.
:::
