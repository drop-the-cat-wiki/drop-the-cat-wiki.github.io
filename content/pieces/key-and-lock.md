---
title: Key & Lock
level: 70
summary: A chained hole. It cannot move until you have swallowed the cats that hold its keys.
says: Chained holes can't move until unlocked. Collect keys to unchain.
also: [chain, padlock, keys, chained, unlock]
art: {map: "BB\nBB", set: ["hole 0,0 lock y 3"]}
picture: key-and-lock-colours
picture_text: Two chained holes, and cats holding the keys.
facts: {Kind: Hole, Moves: Not until it is unlocked}
demo:
  text: The blue hole is chained. The red cats hold the green keys.
  map: |
    BB.r
    ...r
    bRRb
  set: ["hole 0,0 lock g 2", "cat 0,3 key g", "cat 1,3 key g"]
---
A **chained hole** has coloured chains across it and a padlock in the middle. Until you have collected enough keys, it is as solid as a wall.

## How it works

- The number on the padlock is how many keys are still needed. The hole's own number stays in the corner.
- Swallow a cat that holds a key and you have the key. The key flies to a padlock of that colour, which counts down half a second later, wherever it is.
- At zero the chains fall off and the hole moves like any other.
- A key fits only a padlock of its own colour. There are ten colours. Silver keys first come on [[level 70]], green and dark blue on [[level 71]], red on [[level 87]], gold on [[level 94]], light blue on [[level 105]], purple on [[level 153]], black on [[level 828]], orange on [[level 1650]] and pink on [[level 1767]]. A padlock can ask for up to eight keys ([[level 2237]]).
- One key serves one padlock. If two holes have padlocks of the same colour, the game chooses which one gets the key. Up to level 5000 this happens only on [[level 1697]].

:::warning
The colour of the key has nothing to do with the colour of the cat that holds it. A red cat can hold a blue key.
:::

## With other pieces

- **[[box|Boxes]] and [[cat-tower|towers]]:** the cats in them can hold keys. If you see fewer keys than the padlock asks for, the rest are in there.

## Tips

- Take the cats with keys first, and clear the way for the holes that need them.
- With two padlocks, find the one that has to open first. On [[level 87]] one of the three red keys is on a dark blue cat, and the only dark blue hole is behind the silver padlock. So the silver keys come first, and then the dark blue hole can fetch the red key.

![Level 87: the dark blue hole has to be unlocked before the light blue one](key-and-lock-order)
