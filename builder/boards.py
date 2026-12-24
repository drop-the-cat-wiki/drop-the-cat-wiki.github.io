"""Everything the build needs from the board code in theme/board/, in one call to node."""
import json
import subprocess

from .site import ROOT


def run(site, home):
    """Draws the art, checks the demos and solutions, and finds out which pieces each level has."""
    maps, art, demos = {"main page": home["demo"]}, [], {"main page": None}
    for e in site.entries.values():
        if e.art:
            maps[f"art-{e.slug}"] = e.art
            art.append(f"art-{e.slug}")
        if e.demo:
            maps[e.slug] = e.demo
            demos[e.slug] = e.demo.get("tool")
    for k in "wknbrpugyo":
        maps[f"cat-{k}"] = {"map": k}
        art.append(f"cat-{k}")
    jobs = {"maps": maps, "art": art, "demos": demos, "levels": site.levels}
    done = subprocess.run(["node", ROOT / "builder/boards.mjs"], input=json.dumps(jobs), capture_output=True, text=True)
    if done.returncode:
        raise SystemExit(done.stderr[-1500:])
    out = json.loads(done.stdout)

    site.errors += out["problems"]
    site.colours, site.sounds, site.boards = out["colours"], out["sounds"], out["boards"]
    for name, svg in out["art"].items():
        site.files[f"img/{name}.svg"] = svg.encode()
    for n, level in site.levels.items():
        # In the order of the menu, not of the board code.
        level["pieces"] = [e.slug for e in site.kinds["pieces"] if e.slug in out["pieces"][str(n)]]
