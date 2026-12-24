"""What the tools share: where things are, the colours, and how to read a capture.

The captures and the program that reads them belong to the solver project, which is not in this repository. It is expected
in the folder above this one. build_reader.py builds the program; set DROPCAT_READER if it is somewhere else.
"""
import os
import re
import subprocess
from functools import cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOLVER = ROOT.parent
READER = Path(os.environ.get("DROPCAT_READER", Path.home() / ".cache/dropcat-wiki-reader/target/release/dropcat"))
WIKI_READER = "made for the wiki, 3"  # a line in what it says, see build_reader.py. Raise the number if it says something new
CATS = ROOT / "images/cats"

# Sprites show a cell of CELL pixels and EDGE pixels around it.
CELL, EDGE = 160, 16
SIZE = CELL + 2 * EDGE

# Colour letter -> RGB of the outlines, from the table of the board code.
_INK = re.findall(r"^  (\w): \['#\w+', '#(\w+)'", (ROOT / "theme/board/constants.js").read_text(), re.M)
OUTLINES = {k: tuple(bytes.fromhex(colour)) for k, colour in _INK}


def capture(level):
    """The screenshot of a level before the first move."""
    return SOLVER / f"evidence/L{level:03}_start.png"


def read(picture):
    """What the solver's reader says about a picture of a board, as text."""
    return subprocess.run([READER, "read", picture], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, cwd=SOLVER, timeout=60).stdout


@cache
def reading(level):
    """What the solver's reader says about the capture of a level, as text."""
    return read(capture(level))


def grid(level):
    """(left, top, pitch) of the cells in the capture, in pixels, or None if it cannot be read."""
    m = re.search(r"grid ([\d.]+),([\d.]+) pitch ([\d.]+)", reading(level))
    return m and tuple(map(float, m.groups()))
