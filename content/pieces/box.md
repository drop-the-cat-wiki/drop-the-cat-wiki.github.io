---
title: Box
level: 7
common: true
summary: A queue of cats outside the wall. They jump into a matching hole that stops in front.
says: Boxes hold a certain number of cats. The yarn ball shows the next cat's color.
also: [yarn ball, queue, hidden cats]
art: {map: ".", set: ["box 0,0 left g b b"]}
picture: box
picture_text: Two pink cats left in this box.
facts: {Kind: Board piece, Moves: "No"}
demo:
  text: Park the pink hole in front of the box. The yarn ball tells you which colour comes next.
  map: |
    ..PP
    ....
    .GG.
  set: ["box 1,0 left p g g p"]
---
A **box** sits outside the wall and opens onto one cell of the board. It opens to one side only, up, down, left or right, and a hole has to rest on the cell beside that side. The cats inside wait in a queue, and you see only the first two.

## How it works

- Stop any part of a [[hole]] on the cell in front of the box. If the front cat matches, it jumps in and the next one moves up.
- The hole goes on swallowing until the front cat has another colour, the box is empty or the hole is full.
- The number on the yarn ball is how many cats are left. With one cat left the yarn ball is gone. The longest queue up to level 1128 is 19 cats (levels 378, 729 and 952).
- The **colour** of the yarn ball is the colour of the second cat.
- An empty box stays on the wall and does nothing.
- Boxes can also stand in the middle of the board, back to back as on [[level 321]] or one above the other as on [[level 333]]. Each opens to its own side only.

![The front cat is green and the second is blue, so the yarn ball is blue](box-two-colours)

## With other pieces

- **[[star|Stars]]:** a star cat at the front waits for a starry hole. A plain hole of its colour can stand there and nothing happens.
- **[[key-and-lock|Keys]]:** cats in a box can hold keys.
- **[[rope|Scissors]]:** they can hold scissors too. If you see fewer than the rope has strands, the rest are in a box.
- **[[layer|Layers]]:** a layer that opens while the hole is standing at a box takes nothing from it. Drag the hole away and back.
- **Two boxes at once:** a hole with room for one cat can touch two boxes whose front cats both match. On [[level 102]] the cat from the box below went in, and the other stayed. That was seen once, so do not count on it.
- **Ice:** ice can lie over the cells beside a box. The box's yarn ball and its cats stay in front of the ice (levels 451 and 501). See [[frozen-cat]].

## Tips

:::tip
Work out the hidden cats. Add up the numbers of one colour's holes and take away the cats of that colour you can see. The rest are in the boxes.
:::

- With more than one box, that sum tells you which colours are hidden, but not which box holds each one. On [[level 38]] a black cat waited behind two green ones and showed only when both were gone. Keep a second way open until you have seen the last cat.
- Keep the cell in front of a box clear. Several colours usually have to visit it in turn.
- Bring the hole for the second cat close before you take the first.
