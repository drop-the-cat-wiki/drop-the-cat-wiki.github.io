---
title: Cat Gate
level: 250
summary: A wooden fence on the edge of a hole. No cat falls in over it.
says: CatGate prevents cats from falling.
also: [fence, gate, wooden fence, orange fence]
art: {map: "PP", set: ["hole 0,0 gate up", "hole 0,0 gate down"]}
picture: cat-gate
picture_text: The white hole has a fence above and below, so its two cats have to come in from the side.
facts: {Kind: Hole, Moves: Like any hole}
demo:
  text: The pink hole is fenced above and below. Go round, and take the cats from the side.
  map: |
    ..p.
    ..P.
    ..P.
    ..p.
  set: ["hole 1,2 gate up", "hole 1,2 gate down"]
---
A **Cat Gate** is an orange fence on one or more edges of a [[hole]]. A cat cannot fall in over a fenced edge.

## How it works

- Pushed against a cat with its fenced edge, the hole stops, even if the cat has the right colour.
- Over every edge without a fence, cats fall in as usual.
- The fence belongs to the hole and moves along with it.

:::unknown
Whether cats in a [[box]] or on a [[cat-tower]] can still jump in over a fence.
:::

## Tips

:::tip
Look for the open edges first. Then bring the hole to the row or column of the cat, and slide in with an open edge ahead.
:::

- A fenced hole needs free floor beside the cat. Clear that floor before you move the hole there.
