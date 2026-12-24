"""The state of one build: what was read, what will be written, and what went wrong."""
import json
import re
from html import unescape
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
TYPES = yaml.safe_load((ROOT / "types.yaml").read_text())


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", unescape(text).lower()).strip("-")


class Site:
    def __init__(self):
        self.errors = []  # shown together at the end; with any error nothing is written
        self.files = {}  # path in docs/ -> bytes
        self.pages = {}  # path in docs/ -> HTML
        self.entries = {}  # slug -> Entry
        self.kinds = {kind: [] for kind in TYPES}  # kind -> its entries in the order of the menu
        levels = json.loads((ROOT / "data/levels.json").read_text())
        self.levels = {int(n): levels[n] for n in sorted(levels, key=int)}
        # Filled by boards.run().
        self.boards, self.colours, self.sounds = {}, {}, {}

    @property
    def solved(self):
        return sum("solution" in level for level in self.levels.values())

    def error(self, where, text):
        self.errors.append(f"{where}: {text}")
