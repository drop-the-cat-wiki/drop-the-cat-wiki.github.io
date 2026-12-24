#!/usr/bin/env python3
"""Takes the cats out of the captures, so that the boards show the game's own picture and not a drawing of it.
All cats of a colour are the same picture. They blink and lean, so each sprite is the middle value of many cats that sit still;
that also removes what is around them. The floor is known, so the edge gets its true transparency.
make_sprites.py [sitting] [lying] [behind] [keys]   does only those; without a name it does all, side by side."""
import json, os, pathlib, re, subprocess, sys
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from functools import cache
import numpy as np
from PIL import Image
from scipy import ndimage
HERE = pathlib.Path(__file__).resolve().parent.parent; TOP = HERE.parent; OUT = HERE / "images/cats"
READER = pathlib.Path(os.environ.get("DROPCAT_READER", pathlib.Path.home() / ".cache/dropcat-wiki-reader/target/release/dropcat"))
CELL, EDGE = 160, 16  # pixels of a cell in a sprite, and what is kept around it
SIZE = CELL + 2 * EDGE
OUT.mkdir(parents=True, exist_ok=True)
GROUPS = ["sitting", "lying", "behind", "keys"]
if len(sys.argv) == 1:
    # The others look at the sitting cats, so those come first.
    run = lambda *g: [subprocess.Popen([sys.executable, __file__, x]) for x in g]
    sys.exit(max(p.wait() for g in (GROUPS[:1], GROUPS[1:]) for p in run(*g)))

@cache
def grid(level):
    text = subprocess.run([READER, "read", TOP / f"evidence/L{level:03}_start.png"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, cwd=TOP).stdout
    m = re.search(r"grid ([\d.]+),([\d.]+) pitch ([\d.]+)", text)
    return m and tuple(map(float, m.groups()))

def cut(im, g, r, c):
    left, top, p = g; m = p * EDGE / CELL; x, y = left + c * p, top + r * p
    return np.asarray(im.resize((SIZE, SIZE), Image.BICUBIC, box=(x - m, y - m, x + p + m, y + p + m)), float)

def still(samples):
    """The middle value of the samples that look most alike: the cat at rest."""
    a = np.stack(samples); mid = np.median(a, 0)
    inner = np.s_[:, EDGE + 8:-EDGE - 8, EDGE + 16:-EDGE - 16]
    for _ in range(4):
        far = np.abs(a - mid)[inner].mean((1, 2, 3)); mid = np.median(a[np.argsort(far)[:max(5, len(a) // 3)]], 0)
    return mid

levels = {int(k): v["board"] for k, v in json.loads((HERE / "data/levels.json").read_text()).items()}
big = sorted((l for l in levels if (TOP / f"evidence/L{l:03}_start.png").exists()), key=lambda l: max(levels[l]["w"], levels[l]["h"] * .8))  # small boards have big cells

def save(name, rgb, alpha):
    # Colour under the see-through part comes from the nearest solid pixel, so no floor shows at the edge when it is scaled.
    near = ndimage.distance_transform_edt(alpha < .98, return_distances=False, return_indices=True)
    rgb = np.where((alpha < .98)[..., None], rgb[tuple(near)], rgb)
    im = Image.fromarray(np.dstack([rgb, alpha * 255]).round().clip(0, 255).astype("uint8"), "RGBA")
    im.save(OUT / f"{name}.webp", quality=90, alpha_quality=100, method=6, exact=True)
    print(name, (OUT / f"{name}.webp").stat().st_size, "bytes")

def sitting():
    MOST, count, todo = 36, defaultdict(int), []  # the biggest pictures first, until there are enough of every kind
    for l in big:
        want = [q for q in levels[l]["cats"] if not {"key", "cut", "angry"} & set(q) and count[q["k"]] < MOST]
        for q in want: count[q["k"]] += 1
        if want: todo.append((l, want))

    def take(job):
        l, want = job; b, g = levels[l], grid(l)
        if not g: return [], []
        im = Image.open(TOP / f"evidence/L{l:03}_start.png").convert("RGB")
        used = {(h["r"] + r, h["c"] + c) for h in b["holes"] for r, c in h["cells"]} | {(q["r"], q["c"]) for q in b["cats"] + b["boxes"]} | {tuple(w) for w in b["walls"]}
        free = [(r, c) for r in range(1, b["h"] - 1) for c in range(1, b["w"] - 1) if not any((r + y, c + x) in used for y in (-1, 0, 1) for x in (-1, 0, 1))]
        return [(q["k"], cut(im, g, q["r"], q["c"])) for q in want], [cut(im, g, *q) for q in free[:2]]

    cats, floor = defaultdict(list), []
    with ThreadPoolExecutor(4) as pool:
        for found, empty in pool.map(take, todo):
            for k, a in found: cats[k].append(a)
            floor += empty
    floor = np.median(np.stack(floor), 0)

    plain = {}
    for k in "wobugkrypn":
        mid = still(cats[k]); off = np.abs(mid - floor).max(2)
        off[:EDGE - 6] = off[EDGE + CELL:] = 0; off[:, :EDGE + 10] = off[:, -EDGE - 10:] = 0  # the neighbours
        label, _ = ndimage.label(off > 14); body = ndimage.binary_fill_holes(label == np.bincount(label.flat)[1:].argmax() + 1)  # red's belly has the colour of the floor
        solid = ndimage.binary_erosion(body, iterations=3)
        line = np.median(mid[body & ~ndimage.binary_erosion(body, iterations=5) & (off > np.percentile(off[body & ~solid], 60))], 0)
        part = (((mid - floor) * (line - floor)).sum(2) / ((line - floor) ** 2).sum(-1)).clip(0, 1)
        alpha = np.where(solid, 1, np.where(body, part, 0))
        plain[k] = mid; save(k, mid, alpha)

    # The star of a starry cat: what is more light blue than the same cat without it.
    pairs = [(plain[k], still(cats[k + "*"])) for k in plain if len(cats[k + "*"]) >= 5]
    behind, seen = (np.median(np.stack(x), 0) for x in zip(*pairs))
    blue = lambda a: np.minimum(a[..., 1], a[..., 2]) - a[..., 0]
    more = blue(seen) - blue(behind); more[:, :EDGE + CELL // 2] = 0
    label, _ = ndimage.label(ndimage.binary_opening(more > 25, iterations=3)); body = ndimage.binary_fill_holes(label == np.bincount(label.flat)[1:].argmax() + 1)
    save("star", seen, np.where(ndimage.binary_erosion(body, iterations=3), 1, np.where(body, more / 130, 0)).clip(0, 1))

# ---------- cats seen from behind (boxes below the board) and cats lying on a tower ----------
# Few of these stand free, so each has its capture named here: level, file, row and column of the box or tower.
# Their surroundings differ, so the closed outline of the cat tells what is cat. debug/ is not kept for ever; the sprites are.
LINE = {"w": (87, 112, 116), "o": (106, 50, 16), "b": (12, 66, 120), "u": (80, 24, 108), "g": (47, 88, 19), "k": (36, 47, 40), "r": (128, 19, 28), "y": (139, 86, 8), "p": (119, 17, 70), "n": (40, 42, 96)}
def screen(name):
    f = TOP / name
    if f.suffix == ".raw": return Image.fromarray(np.array(np.memmap(f, np.uint8, "r", offset=16, shape=(2400, 1080, 4))[..., :3]))
    return Image.open(f).convert("RGB")
def outlined(a, k, low, seeds, gap=4, thin=2):
    """What the outline of a cat closes in, above the row `low` (a share of the cell). Gaps in a dashed outline up to twice `gap` pixels are closed;
    what is narrower than twice `thin` goes."""
    end, side = round(EDGE + low * CELL), EDGE + (20 if k in "oy" and not seeds else 11)  # flaps of the box and the sides of the tower stand outside `side`
    line = np.abs(a - LINE[k]).max(2) < 42
    if k == "w" and seeds: line |= a.min(2) > 236  # no floor is this white
    line = ndimage.binary_closing(np.pad(line, 16), iterations=gap)[16:-16, 16:-16]
    line[:, :side] = line[:, -side:] = False
    free, _ = ndimage.label(~line[:end])
    rim = {*free[0], *free[:, 0], *free[:, -1], *(free[-1] if seeds else [])} - {0}
    body = np.zeros(a.shape[:2], bool); body[:end] = ~np.isin(free, list(rim))
    body = ndimage.binary_opening(body, iterations=thin); label, _ = ndimage.label(body)
    body = label == np.bincount(label.flat)[1:].argmax() + 1
    if not seeds: body[end - 3:end + 6] = body[end - 4]  # goes on down behind the edge of the box
    return body
def soft(body): return (ndimage.gaussian_filter(ndimage.binary_erosion(body).astype(float), .8) * 1.25 - .12).clip(0, 1) * body

def lying():
    for k, l in {"w": 90, "o": 92, "b": 188, "u": 91, "g": 99, "k": 295, "r": 104, "y": 108, "p": 134, "n": 154}.items():
        q = next(q for q in levels[l]["boxes"] if q.get("tower") and (q["queue"][0]["k"] or "?")[0] == k)
        a = cut(screen(f"evidence/L{l:03}_start.png"), grid(l), q["r"] - .3, q["c"])  # the tail reaches into the cell above
        save("lying-" + k, a, soft(outlined(a, k, 1.0, True, 7 if k in "wr" else 4, 5 if k == "k" else 2)))

def sprite(k): return np.asarray(Image.open(OUT / f"{k}.webp").convert("RGB"), float)
BEHIND = {"b": "debug/L057_surprise2.raw", "y": "debug/L081_surprise1.raw", "p": "debug/L096_surprise3.raw", "r": "debug/L102_surprise1.raw", "w": "debug/L148_surprise1.raw",
          "u": "debug/L149_surprise2.raw", "k": "debug/L233_surprise3.raw", "o": "evidence/L112_start.png"}
SECOND = "gn"  # never seen alone: the visible top of the second cat in a box
def behind():
    def first(k):
        l = int(BEHIND[k].split("/L")[1][:3]); im = screen(BEHIND[k]); found = []
        for q in levels[l]["boxes"]:
            if q.get("dir") == "down":
                a = cut(im, grid(l), q["r"] + .8, q["c"]); n = (np.abs(a - LINE[k]).max(2) < 42)[EDGE:EDGE + CELL * 9 // 10, 40:-40].sum()
                if n > 500: found.append((n, len(found), a))
        return min(found)[2]  # the fewest outlines: a cat alone
    base = first("r"); body = outlined(base, "r", .9, False)
    for k in BEHIND: a = first(k); save("behind-" + k, a, soft(outlined(a, k, .9, False, 4, 6 if k in "oy" else 2)))
    y, x = np.mgrid[:SIZE, :SIZE] / CELL - EDGE / CELL
    cutoff = int(EDGE + .54 * CELL); tail = lambda a, k: ndimage.gaussian_filter1d((np.abs(a[cutoff, 56:-40] - LINE[k]).max(1) < 60).astype(float), 1.5)
    for k in SECOND:
        # Tails wag: take the cat whose tail goes on best in the lower half.
        some = [cut(screen(f"evidence/L{l:03}_start.png"), grid(l), q["r"] + 1.13, q["c"]) for l in big for q in levels[l]["boxes"]
                if q.get("dir") == "down" and len(q["queue"]) > 1 and q["queue"][1]["k"] == k and q["queue"][0]["k"] != k]
        a = min(some, key=lambda a: np.abs(tail(a, k) - tail(base, "r")).sum())
        # Where the box or the yarn hides it: the red cat, which has no pattern either, in this cat's own three colours.
        seen = (y < .54) & ~((x < .4) & (y > .36))
        spot = lambda p, y: p[int(EDGE + y * CELL), int(EDGE + .19 * CELL)]
        old, new = (np.array([LINE[c], spot(sprite(c), .5), spot(sprite(c), .82)], float) for c in ("r", k))
        order = np.argsort(old.sum(1)); light = base.sum(2)
        painted = np.dstack([np.interp(light, old.sum(1)[order], new[order, i]) for i in range(3)])
        save("behind-" + k, np.where(seen[..., None], a, painted), soft(body))

FLOOR = (243, 207, 183), (251, 233, 223)  # a tile, and what is between them
def keys():
    jobs, n = [], defaultdict(int)
    for l in big:
        want = [q for q in levels[l]["cats"] if q.get("key", "hand") != "hand" and q["key"] != q["k"][0] and n[q["key"]] < 16]
        for q in want: n[q["key"]] += 1
        if want: jobs.append((l, want))
    plain = {k: sprite(k) for k in LINE}; held = defaultdict(list)
    with ThreadPoolExecutor(4) as pool:
        for l, want, im in pool.map(lambda j: (*j, screen(f"evidence/L{j[0]:03}_start.png")), jobs):
            for q in want: a = cut(im, grid(l), q["r"], q["c"]); held[q["key"]].append((np.min([np.abs(a - c).max(2) for c in (plain[q["k"][0]], *FLOOR)], 0) > 20, a))
    y = np.mgrid[:SIZE, :SIZE][0] / CELL - EDGE / CELL
    shape = {}
    for key, some in held.items():
        mask = (np.mean([m for m, _ in some], 0) > .6) & (y > .4) & (y < .97)
        mask = ndimage.binary_opening(ndimage.binary_closing(mask, iterations=2), iterations=2)
        label, _ = ndimage.label(mask)
        shape[key] = label == np.bincount(label.flat)[1:].argmax() + 1
    # The bow of the white key is nearly the colour of the floor. All keys have one shape.
    for key, some in held.items(): save("key-" + key, np.median([a for _, a in some], 0), soft(shape["r" if key == "w" else key]))

for g in sys.argv[1:]: globals()[g]()
