---
title: Barricade
level: 550
summary: A fish bone across striped squares that shuts off part of the board. Every cat that falls makes it one square shorter.
says: Shorten the barricade piece by piece by collecting cats
also: [fish bone, fishbone, bones, paw block, grey block, stripes]
icon: barricade
picture: barricade
picture_text: Level 550 is split in two by a barricade of six squares.
facts: {Kind: Block, Moves: "No"}
demo:
  text: The two yellow cats on the left make the barricade two squares shorter. Then the pink hole gets through.
  map: |
    Y...p
    y....
    y....
    P....
  set: ["hole 0,0 need 2", "barricade 0,2 1,2 2,2 3,2"]
---
A **barricade** is a fish bone that lies across striped squares. It starts at a grey block with a red paw, and the fish's head is at the other end. We first met it on [[level 550]].

## How it works

- No hole can move over the striped squares or the grey block.
- Every [[cat]] that falls takes **one square** off the barricade. The colour of the cat and of the hole do not matter.
- It gets shorter from the **head**. The square beside the grey block goes last.
- A square that is free is ordinary floor. Holes can use it at once.
- When the whole fish bone is gone, the paw turns **green**. The grey block stays where it is and still blocks its square.

:::tip
Look at the head's end first, because that is where the way opens. A hole that is three squares tall needs three cats before it fits through a barricade that runs down the board.
:::

:::tip
Start with the cats you can reach on each side. On level 550 there are three of them, and three free squares are just enough to get across.
:::

No booster works on the barricade itself, but every cat that a booster takes away makes it one square shorter.
