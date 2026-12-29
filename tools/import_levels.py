#!/usr/bin/env python3
"""Fills data/levels.json from the captures of the solver project: the board of every level, and a solution if one is certain.

    import_levels.py          adds new levels and tries again those without a solution
    import_levels.py --all    reads all levels again
    import_levels.py 200 271  reads these levels again
"""
import json
import os
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

from clock import clock
from clock_cats import seconds
from common import OUTLINES, READER, ROOT, SOLVER, WIKI_READER, capture, grid, read, reading

LEVELS = ROOT / "data/levels.json"
# The reader numbers what cats hold: 0 to 6 are keys, 7 is a paw, and from 8 on scissors.
KEYS = [*"gnwrybu", "hand"]
SCISSORS = "kbgwpourny"
# The reader numbers the rocket of a Rocat from 18 on: 18 red, 19 blue, 20 green.
ROCKETS = "rbg"
SIDES = {"up": (-1, 0), "down": (1, 0), "left": (0, -1), "right": (0, 1)}
WOOD = [(225, 175, 70), (195, 149, 48), (139, 105, 27), (165, 126, 39)]
# What a scratcher hides where the picture of it is lost, but the log of the play still has the board as text.
NOTED = {
    319: {"cats": [{"r": 0, "c": 1, "k": "o*"}], "holes": [{"r": 0, "c": 2, "k": "o*", "need": 3, "cells": [[0, 0], [0, 1], [0, 2]]}]},
    557: {"cats": [], "holes": [{"r": 7, "c": 3, "k": "u", "need": 3, "cells": [[0, 0], [0, 1], [1, 0]]}]},
}
FRAMES = {"Hard": (157, 96, 207), "Super Hard": (209, 96, 139), "": (96, 178, 207)}


class Unreadable(Exception):
    pass


def held(number):
    number = int(number)
    if number < len(KEYS):
        return {"key": KEYS[number]}
    if number >= len(KEYS) + len(SCISSORS):
        return {"rocket": ROCKETS[number - len(KEYS) - len(SCISSORS)]}
    return {"cut": SCISSORS[number - len(KEYS)]}


def cat_at(b, r, c):
    return next(q for q in b["cats"] if (q["r"], q["c"]) == (int(r), int(c)))


# ---------- the lines of the reader ----------
# Each function takes the board, a function that turns the reader's letters into colours, and the groups of its pattern.
# For a new piece, add a function and its pattern to LINES.
def hole(b, colour, letter, r, c, need, rest):
    h = {"r": int(r), "c": int(c), "k": colour(letter), "need": int(need)}
    if "up-down" in rest:
        h["axis"] = "v"
    if "left-right" in rest:
        h["axis"] = "h"
    if layers := re.findall(r"then (\w)", rest):
        h["layers"] = [{"k": colour(x)} for x in layers]
    b["holes"].append(h)


def cells(b, colour, i, rest):
    h = b["holes"][int(i)]
    h["cells"] = [list(map(int, p.split(","))) for p in rest.split() if "," in p]
    if "sand" in rest and not h.get("hands"):
        h.update(sand=True, k="w")


def fence(b, colour, i, side, y, x):
    side = {"top": "up", "bottom": "down"}.get(side, side)
    b["holes"][int(i)].setdefault("gates", []).append([int(y), int(x), side])


def stitches(b, colour, i, j):
    b["ties"].append([int(i), int(j)])


def box(b, colour, kind, r, c, letters, seen):
    queue = [{"k": colour(x) if i < int(seen) else None} for i, x in enumerate(letters)]
    b["boxes"].append({"r": int(r), "c": int(c), "queue": queue, **({"tower": True} if kind == "tower at" else {})})


def held_in_box(b, colour, number, place):
    b["boxes"][-1]["queue"][int(place) - 1].update(held(number))


def held_on_floor(b, colour, number, r, c):
    cat_at(b, r, c).update(held(number))


def rocket_blocks(b, colour, i, k, n):
    # All star blocks of one colour: a group that a rocket of that colour clears, n of them.
    b["holes"][int(i)].update(sand=True, rocket={"key": ROCKETS[int(k)], "n": int(n)})


def rope(b, colour, i, strands, number):
    b["holes"][int(i)]["rope"] = {"key": SCISSORS[int(number) - len(KEYS)], "n": int(strands)}


def angry(b, colour, r, c, seconds):
    cat_at(b, r, c)["angry"] = int(seconds)


def path(b, colour, letters, places):
    if letters == "no hole":
        raise Unreadable("a Color Path has the colour of no hole or cat, so the reader cannot name it")
    # With starry holes there are two letters for one colour.
    b.setdefault("paths", []).extend([*map(int, p.split(",")), colour(letters[0])[0]] for p in places.split())


def ice(b, colour, i, n):
    b["holes"][int(i)]["ice"] = int(n)


def hidden(b, colour, i, n):
    # The reader calls it a rope with scissors of colour 254, see HIDDEN in the solver.
    b["holes"][int(i)]["hidden"] = int(n)


def frozen(b, colour, r, c, n):
    cat_at(b, r, c)["ice"] = int(n)


def barricade(b, colour, r, c, n):
    # The square that goes last lies beside the block, and the reader gives the squares in the order of the board.
    b.setdefault("bars", []).append((int(n), [int(r), int(c)]))


def dynamite(b, colour, i, n):
    b["holes"][int(i)]["dynamite"] = int(n)


def join_barricades(b):
    """From the single squares of the reader to whole barricades: the block, then its squares outwards."""
    left, found = sorted(b.pop("bars", []), reverse=True), []

    def beside(p, q):
        return abs(p[0] - q[0]) + abs(p[1] - q[1]) == 1

    while left:
        n, first = left.pop(0)
        cells = [first]
        while found_next := [x for x in left if x[0] == n - len(cells) and beside(x[1], cells[-1])]:
            # Where two barricades meet, this one goes on straight.
            if len(cells) > 1:
                found_next.sort(key=lambda x: x[1] != [2 * cells[-1][0] - cells[-2][0], 2 * cells[-1][1] - cells[-2][1]])
            after = found_next[0]
            left.remove(after)
            cells.append(after[1])
        # Straight on backwards from the squares, if there are two, else any wall beside it.
        blocks = [w for w in b["walls"] if beside(w, first)]
        if len(cells) > 1:
            blocks.sort(key=lambda w: [2 * first[0] - cells[1][0], 2 * first[1] - cells[1][1]] != w)
        if not blocks:
            raise Unreadable("a barricade without its block")
        b["walls"].remove(blocks[0])
        found.append({"block": blocks[0], "cells": cells})
    if found:
        b["barricades"] = found


def scratcher(b, colour, i, n):
    # The reader also calls it sand, because it takes no cats.
    b["holes"][int(i)].pop("sand", None)
    b["holes"][int(i)].update(hands=int(n), k="w")


def lock(b, colour, i, n, key):
    b["holes"][int(i)]["lock"] = {"key": KEYS[int(key)], "n": int(n)}


def under_scratcher(b, colour, i):
    # The reader only guesses this hole, from the cats that have no other. See `look_under`.
    b["holes"][int(i)]["guess"] = True


def carried(b, colour):
    # A cat in a bowl that moves with its hole (level 850 on). The wiki's solver does not know the bowl, so no solution can be checked.
    raise Unreadable("a hole carries a cat in a bowl, which the wiki's solver does not know yet")


LINES = [(re.compile(pattern), read) for pattern, read in [
    (r"hole \d+ carries the cat", carried),
    (r"hole \d+: (\S) at row (\d+) col (\d+), \d+ cells, needs (\d+)(.*)", hole),
    (r"cells (\d+): (.*)", cells),
    (r"fence on hole (\d+): (\w+) of its cell (\d+),(\d+)", fence),
    (r"holes (\d+) and (\d+) are stitched", stitches),
    (r"(box onto|tower at) row (\d+) col (\d+): (\w*) \(first (\d+) seen\)", box),
    (r"  key (\d+) on its cat (\d+)$", held_in_box),  # not the lines that end in "(a guess)"
    (r"key (\d+) on the cat at row (\d+) col (\d+)", held_on_floor),
    (r"block (\d+) is a rope: (\d+) scissors of colour 254", hidden),
    (r"the cat at row (\d+) col (\d+) is frozen: (\d+) cats", frozen),
    (r"the barricade at row (\d+) col (\d+): (\d+) cats", barricade),
    (r"block (\d+) is a rope: (\d+) scissors of colour (\d+)", rope),
    (r"block (\d+) is all star blocks of colour (\d): (\d+) rockets", rocket_blocks),
    (r"path for (no hole|\w+) at (.*)", path),
    (r"angry at row (\d+) col (\d+): (\d+)", angry),
    (r"hole (\d+) is under ice: (\d+)", ice),
    (r"hole (\d+) has dynamite: (\d+)", dynamite),
    (r"hole (\d+) is +a scratcher: (\d+) hands", scratcher),
    (r"hole (\d+) is chained: (\d+) keys of colour (\d)", lock),
    (r"hole (\d+) is under a scratcher", under_scratcher),
]]


# ---------- boards in the hand format ----------
# From this level on the board is taken from the text of the solver project's `draft` command (see src/hand.rs there),
# which has the carriers and the lockdown holes. A board corrected by hand goes before what the reader says.
HAND_FROM = 851
DRAFTER = SOLVER / "target/release/dropcat"


def draft(picture):
    return subprocess.run([DRAFTER, "draft", picture], capture_output=True, text=True, cwd=SOLVER, timeout=60).stdout


def from_hand(text, checked=False):
    """A board and (left, top, pitch) from the hand format. Unless checked by hand, any doubt of the reader stops it."""
    lines = [s for s in (x.strip() for x in text.split("\n")) if s and not s.startswith("draft")]
    if not checked and (doubts := [s for s in lines if s.startswith("# ")]):
        raise Unreadable(doubts[0].lstrip("# ")[:120])
    lines = [s.split("  #")[0].strip() for s in lines if not s.startswith("# ")]
    colours, rows, rest, place, mapping = [], [], [], None, False
    for line in lines:
        words = line.split()
        if mapping and len(words) == 1:
            rows.append(words[0])
            continue
        mapping = words[0] == "map"
        if words[0] == "grid":
            place = tuple(map(float, words[1:4]))
        elif words[0] == "colour":
            # A colour without numbers is new to the reader: there is no telling which it is.
            colours.append(nearest(", ".join(words[2:5])) + ("*" if words[-1] == "star" else "") if len(words) > 4 else None)
        elif not mapping:
            rest.append(words)
    if not place or not rows:
        raise Unreadable(text.strip().split("\n")[-1][:120])

    def colour(letter):
        k = colours[ord(letter.lower()) - ord("a")]
        if not k:
            raise Unreadable("a colour is not known")
        return k

    def spot(word):
        return [int(x) for x in word.split(",")]

    def at(words):
        return [spot(w) for w in words[words.index("at") + 1:] if "," in w]

    b = {"w": len(rows[0]), "h": len(rows), "walls": [], "cats": [], "holes": [], "boxes": [], "ties": []}
    for r, row in enumerate(rows):
        for c, letter in enumerate(row):
            if letter == "!":
                b["cats"].append({"r": r, "c": c, "k": None, "veiled": True})
            if letter == "?":
                raise Unreadable("a cell is not read")
            if letter == "#":
                b["walls"].append([r, c])
            elif letter.islower():
                b["cats"].append({"r": r, "c": c, "k": colour(letter)})
    for words in rest:
        word = words[0]
        if word in ("hole", "sand"):
            cells = at(words)
            top, left = min(r for r, c in cells), min(c for r, c in cells)
            h = {"r": top, "c": left, "k": "w", "need": 0, "cells": [[r - top, c - left] for r, c in cells]}
            if word == "sand":
                h["sand"] = True
            else:
                h.update(k=colour(words[2]), need=int(words[words.index("needs") + 1]))
                if "up-down" in words:
                    h["axis"] = "v"
                if "left-right" in words:
                    h["axis"] = "h"
                if "then" in words:
                    h["layers"] = [{"k": colour(x)} for x in words[words.index("then") + 1:] if len(x) == 1]
                if all(rows[r][c] == "~" for r, c in cells):
                    h["guess"] = True  # it lies under a block
            b["holes"].append(h)
        elif word == "fence":
            r, c = spot(words[2])
            fence(b, colour, words[1], words[3], r - b["holes"][int(words[1])]["r"], c - b["holes"][int(words[1])]["c"])
        elif word == "carrier":
            h = b["holes"][int(words[1])]
            for r, c in at(words):
                cat = cat_at(b, r, c)
                b["cats"].remove(cat)
                if "bowl" in h:
                    raise Unreadable("a hole with two carriers")
                h["bowl"] = {"k": cat["k"], "dr": r - h["r"], "dc": c - h["c"]}
        elif word == "under":  # a cat that lies under a scratcher
            r, c = spot(words[3])
            b.setdefault("beneath", []).append({"r": r, "c": c, "k": colour(words[1])})
        elif word == "lockdown":
            b["holes"][int(words[1])]["lockdown"] = True
        elif word == "turns":  # the number on a fishbone: it goes down when another hole is full
            b["holes"][int(words[1])]["turns"] = int(words[2])
        elif word == "tie":
            stitches(b, colour, words[1], words[2])
        elif word == "lock":
            h = b["holes"][int(words[1])]
            if words[2] in ("ice", "hidden"):
                h[words[2]] = int(words[3])
                continue
            key, n = int(words[3]), int(words[4].lstrip("x"))
            if key == KEYS.index("hand"):
                scratcher(b, colour, words[1], n)
            elif key >= len(KEYS) + len(SCISSORS):
                rocket_blocks(b, colour, words[1], key - len(KEYS) - len(SCISSORS), n)
            elif key >= len(KEYS):
                rope(b, colour, words[1], n, key)
            else:
                lock(b, colour, words[1], n, key)
        elif word == "key":
            for r, c in at(words):
                # A carrier line stands before the keys, so the cat may sit in a bowl by now.
                bowl = next((h["bowl"] for h in b["holes"] if "bowl" in h and (h["r"] + h["bowl"]["dr"], h["c"] + h["bowl"]["dc"]) == (r, c)), None)
                (bowl if bowl else cat_at(b, r, c)).update(held(words[1]))
        elif word in ("box", "tower"):
            r, c = spot(words[1])
            i = 2 if word == "tower" else 3
            count, seen = int(words[i].lstrip("x")), words[i + 1].replace("-", "")
            queue = [{"k": colour(x)} for x in seen] + [{"k": None} for _ in range(count - len(seen))]
            for name, place_in in (("key", 0), ("second", 1)):
                if name in words and (checked or name == "key"):
                    queue[place_in].update(held(words[words.index(name) + 1]))
            b["boxes"].append({"r": r, "c": c, "queue": queue, **({"tower": True} if word == "tower" else {"dir": words[2]})})
        elif word == "dynamite":
            dynamite(b, colour, words[1], words[2])
        elif word == "fuse":
            angry(b, colour, *spot(words[1]), words[2])
        elif word == "frozen":
            for r, c in at(words):
                frozen(b, colour, r, c, words[1])
        elif word == "barricade":
            for r, c in at(words):
                barricade(b, colour, r, c, int(words[1]) - at(words).index([r, c]))
        elif word == "path":
            if words[1] == "-":
                raise Unreadable("a Color Path for no colour")
            b.setdefault("paths", []).extend([r, c, colour(words[1][0])[0]] for r, c in at(words))
        else:
            raise Unreadable(f"the wiki does not know the line '{' '.join(words)}'")
    join_barricades(b)
    return b, place


# Hand boards that stand in for a piece the reader did not know then, and so must not be drawn: 750 has ropes where
# the game has the star blocks and rockets of the first Rocat level.
STOOD_IN = {750}


def by_hand(level):
    if level in STOOD_IN:
        return None
    log = SOLVER / f"levels/L{level:03}.json"
    found = [h["board"] for h in json.loads(log.read_text()).get("by_hand", []) if h["at"] == 0] if log.exists() else []
    return found[-1] if found else None


def read_hand(level):
    # A board written by hand for the start of the level. Those written later (at > 0) show a board that was played on.
    if start := by_hand(level):
        b, place = from_hand(start, True)
    else:
        b, place = from_hand(draft(capture(level)))
    look_under(level, b, lambda picture: from_hand(draft(picture))[0])
    for cat in b.pop("beneath", []):
        block = next((h for h in b["holes"] if h.get("hands") and (cat["r"], cat["c"]) in cells_on_board(h)), None)
        if not block:
            raise Unreadable("a cat lies under a block that is no scratcher, which the wiki does not know")
        under = block.setdefault("under", {"cats": [], "holes": []})
        if all((q["r"], q["c"]) != (cat["r"], cat["c"]) for q in under["cats"]):
            under["cats"].append(cat)
    towers = [[q["r"], q["c"]] for q in b["boxes"] if q.get("tower")]
    b["walls"] = [q for q in b["walls"] if q not in towers]
    return b, place


# ---------- sandcastles ----------
# A block of sand with a castle on it (level 700 on) never moves. The reader and the solver take it for wall, and so do
# the rules here; `castles` only says which of the walls are to be drawn as sand with a castle.
SAND, CASTLE = (230, 220, 197), (185, 163, 131)


def share(image, place, r, c, y0, y1, x0, x1, rgb, tol):
    """How much of a part of a cell has about this colour."""
    left, top, pitch = place
    part = image.crop((int(left + (c + x0) * pitch), int(top + (r + y0) * pitch), int(left + (c + x1) * pitch), int(top + (r + y1) * pitch)))
    pixels = part.resize((12, 12), Image.NEAREST).load()
    return sum(all(abs(a - v) <= tol for a, v in zip(pixels[x, y], rgb)) for x in range(12) for y in range(12)) / 144


def has_castle(image, place, r, c):
    # The castle stands in the middle of the block or of one arm, so perhaps across cells (see reader.rs).
    return any(share(image, place, r, c, y + 0.3, y + 0.5, x + 0.35, x + 0.65, CASTLE, 12) > 0.4 for y in (0, 0.5) for x in (0, 0.5))


def castles(b, image, place):
    # A block that was read as sand, but has a castle: older boards took it for sand that can be dragged.
    for h in list(b["holes"]):
        if h.get("sand") and not any(k in h for k in ("rope", "rocket", "hands")) and any(has_castle(image, place, *q) for q in cells_on_board(h)):
            i = b["holes"].index(h)
            b["holes"].pop(i)
            b["ties"] = [[j - (j > i) for j in tie] for tie in b["ties"] if i not in tie]
            b["walls"] += [list(q) for q in sorted(cells_on_board(h))]
    if found := [w for w in b["walls"] if share(image, place, *w, 0.05, 0.95, 0.05, 0.95, SAND, 20) > 0.1]:
        b["castles"] = found


# ---------- one level ----------
def read_level(level):
    """Returns the board and the recorded plays, see `plays`."""
    if level >= HAND_FROM or by_hand(level):
        b, place = read_hand(level)
    else:
        place = grid(level)
        b = parse(reading(level))
        look_under(level, b)
        towers = [[q["r"], q["c"]] for q in b["boxes"] if q.get("tower")]
        b["walls"] = [q for q in b["walls"] if q not in towers]
    image = Image.open(capture(level)).convert("RGB")
    for q in b["boxes"]:
        if not q.get("tower") and "dir" not in q:
            q["dir"] = side_of_box(b, q, image, place)
    if level >= 700:  # the level that introduces them
        castles(b, image, place)
    if level >= 500:  # the level that introduces them
        for q in b["cats"]:
            if n := seconds(image, place, q["r"], q["c"]):
                q["clock"] = n
    b["kind"] = kind_of(image)
    return b, plays(level, place)


def parse(text):
    """The reader's text -> board, without what only the picture itself tells."""
    head = re.search(r"grid .*, colours \[(.*)\]", text)
    if not head:
        raise Unreadable(text.strip().split("\n")[-1][:120])
    if WIKI_READER not in text:
        sys.exit("The reader is an old one and leaves things out. Run tools/build_reader.py")
    colours = colours_of(text)

    def colour(letter):
        i = ord(letter.lower()) - ord("a")
        return colours[i] if i < len(colours) else None

    rows = [r for r in text[head.end():].strip().split("\n") if re.fullmatch(r"[a-zA-Z.#~=!?]+", r)]
    b = {"w": len(rows[0]), "h": len(rows), "walls": [], "cats": [], "holes": [], "boxes": [], "ties": []}
    for r, row in enumerate(rows):
        for c, letter in enumerate(row):
            if letter == "!":  # a hidden cat: no reading says its colour, so solve.mjs has to prove it
                b["cats"].append({"r": r, "c": c, "k": None, "veiled": True})
            if letter == "?":
                raise Unreadable("a cell is not read")
            if letter == "#":
                b["walls"].append([r, c])
            elif letter.islower():
                b["cats"].append({"r": r, "c": c, "k": colour(letter)})
    for line in text.split("\n"):
        for pattern, read_line in LINES:
            if m := pattern.match(line):
                read_line(b, colour, *m.groups())
                break
    join_barricades(b)
    return b


def colours_of(text):
    """The colours that the letters a, b, c ... of the reader stand for."""
    line = re.search(r"grid .*, colours \[(.*)\]", text)[1]
    return [nearest(rgb) + ("*" if star == "true" else "") for rgb, star in re.findall(r"\(\[(\d+, \d+, \d+)\], (true|false)\)", line)]


def look_under(level, b, board_of=lambda picture: parse(read(picture))):
    """Gives each scratcher the cats and holes it hides, from the first picture taken after it broke."""
    guesses, b["holes"] = [h for h in b["holes"] if "guess" in h], [h for h in b["holes"] if "guess" not in h]
    blocks = [h for h in b["holes"] if h.get("hands")]
    if not blocks:
        return
    if level in NOTED:
        blocks[0]["under"] = NOTED[level]
        return
    later = []
    for picture in sorted((SOLVER / "debug").glob(f"L{level:03}_surprise*.raw")):
        try:
            later.append(board_of(picture))
        except Unreadable:
            pass
    known = [shape_of(h) for h in b["holes"]]
    for block in blocks:
        spots = cells_on_board(block)
        for q in later:
            if any(h.get("hands") and cells_on_board(h) == spots for h in q["holes"]):
                continue
            cats = [cat for cat in q["cats"] if (cat["r"], cat["c"]) in spots]
            # A hole of the start board may have been dragged here since.
            holes = [h for h in q["holes"] if "guess" not in h and cells_on_board(h) <= spots and shape_of(h) not in known]
            if cats or holes:
                block["under"] = {"cats": cats, "holes": holes}
                break
        else:
            for h in [h for h in guesses if cells_on_board(h) <= spots]:
                # If the cats in sight need a hole as big as the whole scratcher, there is only one way to put it.
                if not h["k"] or cells_on_board(h) != spots:
                    raise Unreadable("a scratcher hides a hole, and no picture shows it")
                del h["guess"]
                block["under"] = {"cats": [], "holes": [h]}


def cells_on_board(h):
    return {(h["r"] + y, h["c"] + x) for y, x in h["cells"]}


def shape_of(h):
    return h["k"], sorted(h["cells"])


def nearest(rgb):
    rgb = tuple(map(int, rgb.split(", ")))
    return min(OUTLINES, key=lambda k: sum(abs(a - b) for a, b in zip(OUTLINES[k], rgb)))


def side_of_box(b, q, image, place):
    """The reader only tells the cell a box opens onto. The box is on the side with the most wood."""
    left, top, pitch = place

    def on_board(r, c):
        return 0 <= r < b["h"] and 0 <= c < b["w"] and [r, c] not in b["walls"]

    def wood(r, c):
        n = 0
        for y in range(16):
            for x in range(16):
                p = (int(left + (c + (x + 0.5) / 16) * pitch), int(top + (r + (y + 0.5) / 16) * pitch))
                if 0 <= p[0] < image.width and 0 <= p[1] < image.height:
                    n += any(max(abs(a - v) for a, v in zip(image.getpixel(p), w)) < 9 for w in WOOD)
        return n

    beside = {side: (q["r"] + dr, q["c"] + dc) for side, (dr, dc) in SIDES.items()}
    return max((side for side in SIDES if not on_board(*beside[side])), key=lambda side: wood(*beside[side]))


def kind_of(image):
    """Normal, Hard or Super Hard, from the colour of the wall around the board."""
    data = image.resize((108, 240), Image.NEAREST).tobytes()
    pixels = list(zip(data[::3], data[1::3], data[2::3]))
    return max(FRAMES, key=lambda kind: sum(max(abs(a - v) for a, v in zip(p, FRAMES[kind])) < 6 for p in pixels))


def plays(level, place):
    """The recorded play and the plan for a level: {"planned", "drags": [[[row, col], ...], ...], "surprises"}.

    A surprise is a row of drags after which the board was not as expected: {"before", "got", "done", "drags"}. The boards
    are texts, and only the first `done` of its drags are among the drags of the play.
    """
    log, plan = SOLVER / f"levels/L{level:03}.json", SOLVER / f"target/check/L{level:03}_start.png.txt"
    found = []  # (planned, drags, surprises)
    # What was really played comes first; a plan was only worked out.
    if log.exists():
        play = json.loads(log.read_text())
        # A play that used a booster is no solution: only a plan of the solver is shown for such a level.
        if not play.get("booster"):
            found.append((False, play["drags"], play["surprises"]))
    if plan.exists():
        found.append((True, drags_of(plan.read_text()), []))

    return [way(place, *play) for play in found]


def new_plan(level, b):
    """A plan made now by the solver, which gets told what lies under the scratchers."""
    if level >= HAND_FROM or by_hand(level):
        # The solver project's own program knows the newest pieces, and reads the start picture by itself.
        try:
            run = subprocess.run([DRAFTER, "drags", capture(level)], capture_output=True, text=True, cwd=SOLVER, timeout=40)
        except subprocess.TimeoutExpired:
            return []
        return [way(read_hand(level)[1], True, drags_of(run.stdout), [])]
    colours, lines = colours_of(reading(level)), []

    def number(k):
        if k not in colours:
            colours.append(k)
        return colours.index(k)

    for under in [h["under"] for h in b["holes"] if "under" in h]:
        lines += [f"cat {number(q['k'])} {q['r']},{q['c']}" for q in under["cats"]]
        lines += [f"hole {number(h['k'])} {h['need']} {h.get('axis', 'free')} " + " ".join(f"{r},{c}" for r, c in sorted(cells_on_board(h))) for h in under["holes"]]
    try:
        run = subprocess.run(
            [READER, "drags", capture(level)],
            env={**os.environ, "DROPCAT_UNDER": "\n".join(lines)},
            capture_output=True, text=True, cwd=SOLVER, timeout=300,
        )
    except subprocess.TimeoutExpired:
        return []
    return [way(grid(level), True, drags_of(run.stdout), [])]


def drags_of(plan):
    return [line.split("|")[0] for line in plan.splitlines() if line[:1].isdigit()]


def way(place, planned, drags, surprises):
    left, top, pitch = place

    def cells_of(drag):
        """"x y x y ..." in pixels -> [[row, col], ...], where whole numbers are the edges of cells."""
        v = drag.split()
        return [[(float(y) - top) / pitch, (float(x) - left) / pitch] for x, y in zip(v[::2], v[1::2])]

    return {
        "planned": planned,
        "drags": [cells_of(d) for d in drags],
        "surprises": [
            {"before": s["before"], "got": s["got"], "done": s["done"], **({"at": s["at"]} if "at" in s else {}), "drags": [cells_of(d) for d in s["path"].split(" then ")]}
            for s in surprises
            if "done" in s  # the oldest records do not say
        ],
    }


# ---------- all levels ----------
def solve(read):
    run = subprocess.run(["node", ROOT / "tools/solve.mjs"], input=json.dumps(read), stdout=subprocess.PIPE, text=True, check=True)
    return json.loads(run.stdout)


def main():
    facts = json.loads((SOLVER / "wiki/levels.json").read_text())
    levels = json.loads(LEVELS.read_text()) if LEVELS.exists() else {}
    captured = sorted(int(m[1]) for f in (SOLVER / "evidence").glob("L*_start.png") if (m := re.fullmatch(r"L(\d+)_start\.png", f.name)))
    asked = [int(a) for a in sys.argv[1:] if a.isdigit()]
    todo = asked or [n for n in captured if "--all" in sys.argv or not levels.get(str(n), {}).get("solution")]

    def attempt(n):
        try:
            return n, *read_level(n)
        except Unreadable as reason:
            print(f"level {n}: not readable: {reason}")

    with ThreadPoolExecutor(8) as pool:
        read = {n: {"board": b, "ways": ways} for n, b, ways in filter(None, pool.map(attempt, todo))}
    solved = solve(read)
    # Where no play is known from beginning to end, the solver makes a new plan.
    again = {n: {"board": read[n]["board"], "ways": new_plan(n, read[n]["board"])} for n in read if "solution" not in solved[str(n)]}
    solved |= {n: level for n, level in solve(again).items() if "solution" in level}
    for n, level in solved.items():
        if "solution" not in level and any(not q["k"] for q in level["board"]["cats"]):
            print(f"level {n}: left out, the colours of its hidden cats are not proven")
            continue
        if "solution" not in level and "solution" in levels.get(n, {}):
            print(f"level {n}: kept as it was, because the new reading has no solution")
            continue
        # Nobody can see what a scratcher hides, so without a solution the board may be impossible as drawn.
        if "solution" not in level and any(h.get("hands") for h in level["board"]["holes"]):
            print(f"level {n}: left out, no solution to show what the scratcher hides")
            continue
        kind, noted = level["board"].pop("kind"), facts.get(n, {}).get("kind", "")
        if n in facts and noted != kind:
            print(f"level {n}: the list says '{noted}', the frame says '{kind}'")
        levels[n] = {"kind": kind, "time": "", **level}
    for n, level in levels.items():
        level["time"] = facts.get(n, {}).get("time") or level["time"] or clock(capture(int(n)))

    # One level on each line, so that changes can be read in git.
    lines = (f'"{n}": {json.dumps(levels[n], separators=(",", ":"), ensure_ascii=False)}' for n in sorted(levels, key=int))
    LEVELS.write_text("{\n" + ",\n".join(lines) + "\n}\n")
    unsolved = sorted((n for n in levels if not levels[n].get("solution")), key=int)
    print(f"{len(levels)} levels, {len(levels) - len(unsolved)} with a solution. Without: {' '.join(unsolved)}")


if __name__ == "__main__":
    main()
