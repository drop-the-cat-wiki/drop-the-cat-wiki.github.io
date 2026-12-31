---
title: Dynamite
level: 600
summary: A hole with a countdown. Fill it before too many other holes are full, or the level is lost.
says: Fill the dynamite hole before other holes to prevent an explosion
also: [bomb, tnt, explosion, explode, countdown, fuse, green number]
icon: dynamite
picture: dynamite
picture_text: Level 601 has two of them, with a 3 and a 5.
facts: {Kind: Hole, Moves: "Yes", Countdown: Other holes that get full}
demo:
  text: The dynamite says 2. Only one other hole may be full before the yellow one is.
  map: |
    YY.p
    yp.o
    P..o
    O.y.
  set: ["hole 0,0 dynamite 2", "hole 2,0 need 2", "hole 3,0 need 2"]
---
**Dynamite** lies on top of a [[hole]]. We first met it on [[level 600]].

## How it works

- The hole itself works like any other. You can drag it, and it takes cats of its own colour.
- The green number counts **other holes**. Each time another hole gets full, it goes down by one.
- It has nothing to do with time or with the number of cats.
- When the dynamite hole is full, the dynamite is gone with it.
- In a [[layer|layered hole]] every layer counts, so one such hole can take off two.
- It explodes the moment the number reaches 0 while its hole is still there, and the level is lost. Its own hole being full a moment later does not save it.
- A board can have several. [[level 601]] has two.

:::warning
The white number in the corner is the number of cats the hole needs, as always. The green one on the dynamite is the countdown.
:::

## Tips

:::tip
With a 3 on it, fill at most two other holes before it. The third sets it off. Pick the ones that stand in its way.
:::

:::tip
You can still use the other holes. A hole that is one cat short of full does not count, so it can clear the way first.
:::

:::tip
Look for its cats first, also in the [[box|boxes]]. If the last one sits behind the only cats that another hole still needs, that hole gets full before you reach it.
:::

:::tip
Too late for that? [[churu]] takes the hole away, the dynamite with it, and the cats it still needs come out of their boxes. That saved level 647 for us with a 1 on the dynamite.
:::
