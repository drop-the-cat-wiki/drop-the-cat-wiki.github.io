#!/usr/bin/env python3
"""Fills data/levels.json from the captures of the solver project: every level's board, and a solution where one is certain.
Run it after more levels have been played. Levels already in the file with a solution are kept as they are (--all redoes them)."""
import json, os, pathlib, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
HERE = pathlib.Path(__file__).resolve().parent.parent; TOP = HERE.parent
READER = pathlib.Path(os.environ.get("DROPCAT_READER", pathlib.Path.home() / ".cache/dropcat-wiki-reader/target/release/dropcat"))
RIMS = {(80, 24, 108): "u", (40, 42, 96): "n", (47, 88, 19): "g", (36, 47, 40): "k", (12, 66, 120): "b", (119, 17, 70): "p", (106, 50, 16): "o", (87, 112, 116): "w", (128, 19, 28): "r", (139, 86, 8): "y"}
ROPES = "kbgwpourny"  # the reader's order of outline colours, from key 8 on
KEYS = [*"gnwrybu", "hand"]  # a cat with a paw counts for the scratchers
WOOD = [(225, 175, 70), (195, 149, 48), (139, 105, 27), (165, 126, 39)]
SIDES = {"up": (-1, 0), "down": (1, 0), "left": (0, -1), "right": (0, 1)}

def board(level):
    f = TOP / f"evidence/L{level:03}_start.png"
    text = subprocess.run([READER, "read", f], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, cwd=TOP, timeout=60).stdout
    grid = re.search(r"grid ([\d.]+),([\d.]+) pitch ([\d.]+), colours \[(.*)\]", text)
    if not grid: return level, None, text.strip().split("\n")[-1][:120]
    left, top, pitch = map(float, grid.groups()[:3])
    kinds = []
    for rgb, star in re.findall(r"\(\[(\d+, \d+, \d+)\], (true|false)\)", grid[4]):
        rgb = tuple(map(int, rgb.split(", ")))
        kinds.append(min(RIMS.items(), key=lambda k: sum(abs(a - b) for a, b in zip(k[0], rgb)))[1] + ("*" if star == "true" else ""))
    of = lambda ch: kinds[ord(ch.lower()) - 97] if ord(ch.lower()) - 97 < len(kinds) else None
    rows = [r for r in text[grid.end():].strip().split("\n") if re.fullmatch(r"[a-zA-Z.#~]+", r)]
    b = {"w": len(rows[0]), "h": len(rows), "walls": [], "cats": [], "holes": [], "boxes": [], "ties": []}
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            if ch == "#": b["walls"].append([r, c])
            elif ch.islower(): b["cats"].append({"r": r, "c": c, "k": of(ch)})
    for l in text.split("\n"):
        if m := re.match(r"hole \d+: (\S) at row (\d+) col (\d+), \d+ cells, needs (\d+)(.*)", l):
            h = {"r": int(m[2]), "c": int(m[3]), "k": of(m[1]), "need": int(m[4])}
            if "up-down" in m[5]: h["axis"] = "v"
            if "left-right" in m[5]: h["axis"] = "h"
            if inner := re.findall(r"then (\w)", m[5]): h["layers"] = [{"k": of(x)} for x in inner]
            b["holes"].append(h)
        elif m := re.match(r"fence on hole (\d+): (\w+) of its cell (\d+),(\d+)", l):
            b["holes"][int(m[1])].setdefault("gates", []).append([int(m[3]), int(m[4]), {"top": "up", "bottom": "down"}.get(m[2], m[2])])
        elif m := re.match(r"cells (\d+): (.*)", l):
            h = b["holes"][int(m[1])]
            h["cells"] = [list(map(int, p.split(","))) for p in m[2].split() if "," in p]
            if "sand" in m[2]: h["sand"] = True; h["k"] = "w"
        elif m := re.match(r"holes (\d+) and (\d+) are stitched", l): b["ties"].append([int(m[1]), int(m[2])])
        elif m := re.match(r"(box onto|tower at) row (\d+) col (\d+): (\w*) \(first (\d+) seen\)", l):
            q = [{"k": of(ch) if i < int(m[5]) else None} for i, ch in enumerate(m[4])]
            b["boxes"].append({"r": int(m[2]), "c": int(m[3]), "queue": q, **({"tower": True} if m[1] == "tower at" else {})})
        elif m := re.match(r"  key (\d+) on its cat (\d+)", l): b["boxes"][-1]["queue"][int(m[2]) - 1].update({"key": KEYS[int(m[1])]} if int(m[1]) < 8 else {"cut": ROPES[int(m[1]) - 8]})
        elif m := re.match(r"key (\d+) on the cat at row (\d+) col (\d+)", l):
            q, k = next(q for q in b["cats"] if (q["r"], q["c"]) == (int(m[2]), int(m[3]))), int(m[1])
            if k < 8: q["key"] = KEYS[k]
            else: q["cut"] = ROPES[k - 8]
        elif m := re.match(r"block (\d+) is a rope: (\d+) scissors of colour (\d+)", l): b["holes"][int(m[1])]["rope"] = {"key": ROPES[int(m[3]) - 8], "n": int(m[2])}
        elif m := re.match(r"angry at row (\d+) col (\d+): (\d+)", l):
            next(q for q in b["cats"] if (q["r"], q["c"]) == (int(m[1]), int(m[2])))["angry"] = int(m[3])
        elif m := re.match(r"hole (\d+) is under ice: (\d+)", l): b["holes"][int(m[1])]["ice"] = int(m[2])
        elif m := re.match(r"hole (\d+) is +a scratcher: (\d+) hands", l): b["holes"][int(m[1])].update(hands=int(m[2]), k="w")
        elif m := re.match(r"hole (\d+) is chained: (\d+) keys of colour (\d)", l): b["holes"][int(m[1])]["lock"] = {"key": KEYS[int(m[3])], "n": int(m[2])}
    for h in b["holes"]:
        if h.get("hands"): h.pop("sand", None)
    if re.search(r"hole \d+ is under a scratcher", text): return level, None, "a hole is hidden under a scratcher"
    # Which side of its cell a box is on: the one with the most wood.
    towers = [[q["r"], q["c"]] for q in b["boxes"] if q.get("tower")]
    b["walls"] = [q for q in b["walls"] if q not in towers]
    im = Image.open(f).convert("RGB")
    def wood(r, c):
        n = 0
        for y in range(16):
            for x in range(16):
                p = (int(left + (c + (x + .5) / 16) * pitch), int(top + (r + (y + .5) / 16) * pitch))
                if 0 <= p[0] < im.width and 0 <= p[1] < im.height: n += any(max(abs(a - v) for a, v in zip(im.getpixel(p), w)) < 9 for w in WOOD)
        return n
    for q in b["boxes"]:
        if not q.get("tower"):
            free = lambda r, c: 0 <= r < b["h"] and 0 <= c < b["w"] and [r, c] not in b["walls"]
            q["dir"] = max((s for s, d in SIDES.items() if not free(q["r"] + d[0], q["c"] + d[1])), key=lambda s: wood(q["r"] + SIDES[s][0], q["c"] + SIDES[s][1]))
    # The colour of the frame tells the kind.
    small = im.resize((108, 240), Image.NEAREST).get_flattened_data() if hasattr(im, "get_flattened_data") else im.resize((108, 240), Image.NEAREST).getdata()
    count = lambda f: sum(max(abs(a - v) for a, v in zip(p, f)) < 6 for p in small)
    b["kind"] = max(((157, 96, 207), "Hard"), ((209, 96, 139), "Super Hard"), ((96, 178, 207), ""), key=lambda k: count(k[0]))[1]
    log, plan = TOP / f"levels/L{level:03}.json", TOP / f"target/check/L{level:03}_start.png.txt"
    ways = []
    if log.exists(): ways.append((False, json.loads(log.read_text())["drags"]))
    if plan.exists(): ways.append((True, [l.split("|")[0] for l in plan.read_text().splitlines() if l[:1].isdigit()]))
    # Drags as cells: [[row, col], ...], in halves of nothing, the finger's own way.
    cells = lambda path: [[(float(y) - top) / pitch, (float(x) - left) / pitch] for x, y in zip(path[::2], path[1::2])]
    return level, b, [{"planned": p, "drags": [cells(d.split()) for d in w]} for p, w in ways]

facts = json.loads((TOP / "wiki/levels.json").read_text())
out = HERE / "data/levels.json"
have = json.loads(out.read_text()) if out.exists() and "--all" not in sys.argv else {}
todo = [int(f.name[1:4]) for f in sorted((TOP / "evidence").glob("L[0-9][0-9][0-9]_start.png")) if not have.get(str(int(f.name[1:4])), {}).get("solution")]
with ThreadPoolExecutor(8) as pool: read = list(pool.map(board, todo))
raw = {}
for level, b, ways in read:
    if b is None: print(f"level {level}: not readable: {ways}"); continue
    raw[level] = {"board": b, "ways": ways}
solved = json.loads(subprocess.run(["node", HERE / "tools/solve.mjs"], input=json.dumps(raw), capture_output=True, text=True, check=True).stdout)
for n, s in solved.items():
    # What a scratcher hides cannot be seen, so without a play that clears it the board may not be winnable.
    if "solution" not in s and any(h.get("hands") for h in s["board"]["holes"]): print(f"level {n}: left out, no solution to show what the scratcher hides"); continue
    f = facts.get(n, {})
    kind = s["board"].pop("kind")
    if f and f.get("kind", "") != kind: print(f"level {n}: the list says '{f.get('kind', '')}', the frame says '{kind}'")
    have[n] = {"kind": kind, "time": f.get("time", ""), **s}
for n, l in have.items(): l["time"] = facts.get(n, l).get("time", "")
out.write_text("{\n" + ",\n".join(f'"{n}": {json.dumps(have[n], separators=(",", ":"), ensure_ascii=False)}' for n in sorted(have, key=int)) + "\n}\n")
none = [n for n in have if not have[n].get("solution")]
print(f"{len(have)} levels, {len(have) - len(none)} with a solution. Without: {' '.join(sorted(none, key=int))}")
