---
title: Layer
level: 30
common: true
summary: A hole inside a hole. Fill the inner colour, and the colour of the rim opens in its place.
says: Remove holes layer by layer, starting with the inner layers.
also: [layered hole, rim, double hole]
art: {map: "WW\nWW", set: ["hole 0,0 layer r"]}
picture: layer-two-holes
picture_text: Purple with green under it, and pink with dark blue under it.
facts: {Kind: Hole, Moves: "Yes"}
demo:
  text: White first. Then look what happens to the hole.
  map: |
    WWw.
    ...w
    r..r
  set: ["hole 0,0 layer r"]
---
A **layered hole** is one hole inside another of the same shape. The colour in the middle swallows cats now. The rim shows the colour that comes next.

## How it works

- Until the inner number reaches zero, cats of the rim's colour block the hole like any others.
- Then the inner layer closes and the next one opens in the same place. The space stays taken.
- The new layer has its own number, which you do not see before. It is usually one cat for each cell.
- Sometimes a layer needs fewer cats than it has cells. This first happens on [[level 177]]. From [[level 2291]] on some layers need more.
- The next layer opens about a second after the last cat has been taken. Only then does the full one count for others.
- Each layer you fill takes one off the number on an [[ice-hole]].

![The white layer is full, and a red one that needs three cats opens](layer-before-after)

:::warning
A new layer does not take cats from a [[box]] it is already standing at. Drag the hole away and bring it back.
:::

![The red cat waits in the box, above the red layer that has just opened](layer-waits-at-box)

## Tips

- Plan where the hole will stand when the inner layer closes. Right beside the next colour is best.
- Do not count on its space before the last layer is done.
- A cat of the rim's colour may stand in the way of the inner layer. Then another hole has to take it, or you need another route.
