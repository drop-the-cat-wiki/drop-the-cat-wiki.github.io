#!/usr/bin/env python3
"""The stopwatches that extra time cats carry: reads their seconds in a capture, and cuts out the pictures of them.

    clock_cats.py        writes images/cats/clock-<seconds>.webp, from the captures in PATTERNS
"""
from functools import cache

import numpy as np
from PIL import Image
from scipy import ndimage

from common import CATS, CELL, EDGE, SIZE, capture, grid

# Stopwatches read by eye: seconds -> level, row, column. They are the patterns for all others. Only captures that the
# reader can read are used here: a level the reader cannot read has no grid, and so no cells to cut.
PATTERNS = {5: (500, 0, 5), 10: (500, 1, 1), 15: (507, 5, 2), 20: (507, 6, 6), 25: (509, 7, 4), 30: (507, 0, 2)}
BLUE = (0, 148, 250)


def cell(image, place, r, c):
    """A cell with a tenth of a cell around it, as all sprites have it. Past the edge of the picture the edge is repeated."""
    left, top, p = place
    m = p * EDGE / CELL
    x, y = left + c * p, top + r * p
    pad = int(m) + 2
    padded = np.pad(np.asarray(image.convert("RGB")), ((pad, pad), (pad, pad), (0, 0)), mode="edge")
    box = (x - m + pad, y - m + pad, x + p + m + pad, y + p + m + pad)
    return np.asarray(Image.fromarray(padded).resize((SIZE, SIZE), Image.BICUBIC, box=box), int)


def watch(a):
    """Which pixels belong to the stopwatch: its black line and all inside it. None if there is none."""
    black = a.max(2) < 45
    black[:SIZE // 4] = False
    label, n = ndimage.label(ndimage.binary_closing(black, iterations=1))
    for i in np.argsort(-np.bincount(label.flat)[1:])[:4] + 1 if n else []:
        shape = ndimage.binary_fill_holes(label == i)
        inside = shape & ~black
        if 2500 < shape.sum() < 12000 and (np.abs(a[inside] - BLUE).max(1) < 25).mean() > 0.03:
            return shape
    return None


# The lower middle of a cell, where the digits are.
DIGITS = np.s_[104:144, 56:136]


def white(a):
    """The digits: white, with their green edge around them, which tells them from the white of the dial."""
    green = (np.abs(a - (46, 96, 1)).max(2) < 50)[DIGITS]
    return ndimage.gaussian_filter(green.astype(float), 1.5)


@cache
def patterns():
    return {n: white(cell(Image.open(capture(level)), grid(level), r, c)) for n, (level, r, c) in PATTERNS.items()}


def seconds(image, place, r, c):
    """The seconds on the stopwatch of the cat in a cell, or None if it has none."""
    a = cell(image, place, r, c)
    if (np.abs(a[70:170, 40:150] - BLUE).max(2) < 25).mean() < 0.03:
        return None
    here = white(a)
    far = sorted((min(np.abs(np.roll(here, (y, x), (0, 1)) - p).mean() for y in range(-4, 5, 2) for x in range(-4, 5, 2)), n) for n, p in patterns().items())
    return far[0][1] if far[0][0] < 0.12 and far[0][0] < 0.75 * far[1][0] else None


def main():
    # All have the same outline in the same place, so the cleanest one serves for all.
    clean = PATTERNS[20]
    alpha = ndimage.gaussian_filter(watch(cell(Image.open(capture(clean[0])), grid(clean[0]), *clean[1:])).astype(float), 0.7) * 255
    for n, (level, r, c) in PATTERNS.items():
        a = cell(Image.open(capture(level)), grid(level), r, c)
        Image.fromarray(np.dstack([a, alpha]).round().clip(0, 255).astype("uint8"), "RGBA").save(CATS / f"clock-{n}.webp", quality=90, alpha_quality=100, method=6)


if __name__ == "__main__":
    main()
