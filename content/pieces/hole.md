---
title: Hole
order: 1
common: true
summary: The thing you drag. It swallows cats of its own colour until its number runs out.
also: [number, badge, swallow, drag]
art: {map: "GG\nG."}
facts: {Kind: Basic, Moves: "Yes, you drag it"}
demo:
  text: Drag the orange hole over both orange cats.
  map: |
    OO..
    ...o
    .o..
---
A **hole** is the only thing you move. Drag it over a [[cat]] of the same colour and the cat falls in.

## How it moves

- Up, down, left and right. Never diagonally. It keeps its shape, except that a [[rocket|Rocket]] takes one tile off it.
- One drag can go round corners. Keep your finger down and the hole follows.
- The whole shape has to fit. A hole two cells wide cannot pass a gap one cell wide.
- It stops at walls, at other holes, at [[sand]], at the stripes of a [[rope]], at a [[color-path|coloured path]] of another colour and at cats of another colour.
- It stays where you let go. Nothing slides or falls by itself.
- A small dark square can stay on the floor where a hole has been dragged. It is only a mark and blocks nothing.

## The number

The number in the corner is how many cats the hole **still needs**. It goes down by one for each cat. At zero the hole closes and disappears, and its space is free.

- At the start the number of a plain hole is the number of its cells: a 2 × 2 hole needs four cats. [[layer|Layered holes]] and holes under [[ice-hole|ice]] are exceptions, and so are single holes on a few levels: on [[level 372]] a hole of three cells needs four cats, and on [[level 314]] one of two cells needs one. Go by the number, not by the size.
- A hole keeps its full size until its last cat. A big one is in the way for a long time.

:::tip
Finish small numbers first. A hole that needs one or two cats is soon gone and leaves you room.
:::

## Special holes

| Hole | What is different |
|---|---|
| [[axis-lock]] | Slides along one line only |
| [[layer]] | A second hole waits under the first |
| [[combined]] | Two holes move as one |
| [[cat-gate]] | Fenced on one or more sides, and no cat falls in over a fence |
| [[key-and-lock]] | Chained until you collect the keys |
| [[star]] | Takes star cats only |
| [[ice-hole]] | Frozen until other holes are full |
| [[hidden-hole]] | Grey, shows its colour once other holes are full |
