#!/usr/bin/env python3
"""Rebuilds the whole play of levels whose record leaves out drags: python3 tools/repair_plays.py FOLDER LEVEL ...

The solver project's record of a level lists the drags that went as expected. When a row of drags ended on another board,
the row stands apart, among the surprises. Here the replay finds out what each of its drags did, and a copy of the record
with all drags in their order goes to FOLDER. A play that does not clear its board gets no copy, and is listed at the end.
"""
import json
import subprocess
import sys
from pathlib import Path

from common import ROOT, SOLVER, grid
from import_levels import Unreadable, read_level

SECONDS = 240  # for one level


def repaired(level):
    """The record with every drag that moved something, or a text that says why there is none."""
    record = json.loads((SOLVER / f"levels/L{level:03}.json").read_text())
    try:
        board, ways = read_level(level)
    except Unreadable as reason:
        return f"not readable: {reason}"
    ways = [w for w in ways if not w["planned"]]
    if len(ways[0]["surprises"]) < len(record["surprises"]):
        return "the record does not say how many drags of a surprise were made"
    try:
        run = subprocess.run(["node", ROOT / "tools/solve.mjs", "--trace"], input=json.dumps({level: {"board": board, "ways": ways}}), capture_output=True, text=True, check=True, timeout=SECONDS)
    except subprocess.TimeoutExpired:
        return "no answer in time"
    solution = json.loads(run.stdout)[str(level)].get("solution")
    if not solution:
        return "the drags do not clear the board"

    left, top, pitch = grid(level)
    # The drags as they were sent, by their places in cells. One that did something else gets the way that the hole went.
    sent = [*record["drags"], *(d for s in record["surprises"] for d in s["path"].split(" then "))]
    cells = [*ways[0]["drags"], *(d for s in ways[0]["surprises"] for d in s["drags"])]
    known = {json.dumps([[round(v, 2) for v in q] for q in points]): text for points, text in zip(cells, sent)}
    drags = []
    for step in solution:
        points = json.dumps([[float(v) for v in q] for q in step["p"]])
        drags.append(known.get(points) or " ".join(f"{left + c * pitch:.0f} {top + r * pitch:.0f}" for r, c in step["p"]))
    batches = [step.get("batch") for step in solution]
    return {**record, "drags": drags, "repaired": {"drags_before": len(record["drags"]), "of_surprise": batches}}


def main():
    folder, levels, failed = Path(sys.argv[1]), [int(a) for a in sys.argv[2:]], {}
    folder.mkdir(exist_ok=True)
    for level in levels:
        result = repaired(level)
        if isinstance(result, str):
            failed[level] = result
            print(f"level {level}: {result}", flush=True)
            continue
        (folder / f"L{level:03}.json").write_text(json.dumps(result, indent=1))
        print(f"level {level}: {result['repaired']['drags_before']} drags, now {len(result['drags'])}", flush=True)
    print(f"{len(levels) - len(failed)} of {len(levels)} plays clear their board. Not: {' '.join(map(str, failed))}")


if __name__ == "__main__":
    main()
