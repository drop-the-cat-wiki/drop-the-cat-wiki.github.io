"""Reads the time limit off the clock in a capture."""
from functools import cache

import numpy as np
from PIL import Image

from common import capture

AREA = (424, 160, 656, 240)
# Clocks read by eye: level -> its four digits. They are the patterns for all others.
KNOWN = {17: "0110", 18: "0120", 23: "0150", 24: "0250", 26: "0340", 30: "0600", 35: "0110", 43: "0300", 89: "0450", 145: "0520"}


def digits(picture):
    """The four digits as small pictures of one size, without the colon."""
    white = np.asarray(Image.open(picture).convert("RGB").crop(AREA)).min(axis=2) > 215
    columns = np.flatnonzero(np.diff(np.concatenate([[0], white.any(axis=0), [0]]).astype(int)))
    signs = [white[:, a:b] for a, b in zip(columns[::2], columns[1::2]) if b - a > 3]
    if len(signs) != 5:
        return []
    del signs[2]
    trimmed = [sign[np.flatnonzero(sign.any(axis=1))[0]:np.flatnonzero(sign.any(axis=1))[-1] + 1] for sign in signs]
    return [np.asarray(Image.fromarray(sign.astype(np.uint8) * 255).resize((20, 30))) / 255 for sign in trimmed]


@cache
def patterns():
    return [(digit, shape) for level, time in KNOWN.items() for digit, shape in zip(time, digits(capture(level)))]


def clock(picture):
    """The time as "1:40", or "" if it cannot be read."""
    found = [min((np.abs(shape - known).mean(), digit) for digit, known in patterns()) for shape in digits(picture)]
    if not found or max(found)[0] > 0.12:
        return ""
    time = "".join(digit for _, digit in found)
    return f"{int(time[:2])}:{time[2:]}"
