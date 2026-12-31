---
title: Angry Cat
level: 170
common: true
summary: A cat on fire with its own countdown. Drop it before the number runs out.
says: Drop the angry cats before time runs out.
also: [flames, fire, countdown, bomb, timer]
art: {map: "n", set: ["cat 0,0 angry 15"]}
picture: angry
picture_text: One cat has 30 seconds, the other only 15.
facts: {Kind: Cat, Moves: "No", Countdown: 8 to 200 seconds, mostly 15 to 60}
demo:
  text: The countdown starts with your first move. Take the angry cat first.
  map: |
    NN.o
    ....
    OOn.
    n..o
  set: ["cat 2,2 angry 9"]
---
An **angry cat** has flames over its head and a number on its body. That number is a countdown in seconds.

## How it works

- It falls into a [[hole]] of its own colour, like any other [[cat]].
- Its countdown starts with your first move and runs as fast as the clock. It is always shorter than the time of the level.
- Each angry cat has its own number. Most are between 15 and 60 seconds. The shortest up to level 5000 is 8 and the longest 200. The first 60 came on [[level 183]], and the first 45 on [[level 186]].
- If it runs out, you lose the level, however much time the clock at the top still shows. An [[extra-time-cat]] gives an angry cat no extra seconds.

:::warning
Do not trust the clock at the top on these levels. The real limit is the lowest number on the board. It also runs on when the game loses its [[no-internet|internet connection]].
:::

A [[time-freeze]] stops angry cats too, for the same ten seconds.

## Tips

- Nothing runs before you move. Find the whole way to the angry cats first.
- With two of them, begin with the lower number.
- The rest of the board can wait.
