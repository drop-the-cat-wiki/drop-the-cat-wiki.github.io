---
title: Cat Tower
level: 90
common: true
summary: A queue of cats standing on the board. They jump into a matching hole on any of its four sides.
says: Towers hold cats, and they can jump into the hole from four sides.
also: [cushion, scratching post, queue]
art: {map: ".", set: ["tower 0,0 w w w w"]}
picture: cat-tower-card
picture_text: The card that introduces the tower.
facts: {Kind: Board piece, Moves: "No"}
demo:
  text: Park both holes beside the tower and watch the queue empty itself.
  map: |
    .UU.
    ....
    ....
    WW..
  set: ["tower 2,1 w u w u"]
---
A **tower** is a [[box]] that stands on the board itself. You see only the cat on top.

## How it works

- Stop any part of a [[hole]] on a cell directly above, below, left or right of the tower. If the top cat matches, it jumps in.
- Several holes can wait beside a tower at once. When a cat of a waiting hole's colour comes up, it jumps in without another drag.
- The number is how many cats are left, with the one on top.
- There is no yarn ball, so you cannot see which colour comes next.
- An empty tower stays on the board as an obstacle. Only its cushion is left.

![The purple hole waits beside the tower. As soon as the white cats are gone, the purple ones jump in](cat-tower-waiting)

:::tip
Park a hole beside the tower early. On [[level 90]] that turns the whole level into two drags.
:::
