#!/usr/bin/env python3
"""Shows levels as the game draws them next to how the wiki draws them, and says how far apart they are.
compare.py 16 150 -o sheet.png     (0 is the same picture; cats blink and lean in the game, so it never gets there)"""
import argparse, json, os, pathlib, re, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
HERE = pathlib.Path(__file__).resolve().parent.parent; TOP = HERE.parent; S = 120  # pixels of a cell
READER = pathlib.Path(os.environ.get("DROPCAT_READER", pathlib.Path.home() / ".cache/dropcat-wiki-reader/target/release/dropcat"))
a = argparse.ArgumentParser(); a.add_argument("level", nargs="+"); a.add_argument("-o", default="compare.png"); a = a.parse_args()
data = json.loads((HERE / "data/levels.json").read_text())

def game(n):
    f = TOP / f"evidence/L{int(n):03}_start.png"
    t = subprocess.run([READER, "read", f], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, cwd=TOP).stdout
    m = re.search(r"grid ([\d.]+),([\d.]+) pitch ([\d.]+)", t)
    if not m: print(f"level {n}: left out, its capture cannot be read"); return None
    x, y, p = map(float, m.groups()); b = data[n]["board"]
    return Image.open(f).convert("RGB").resize(((b["w"] + 1) * S, (b["h"] + 1) * S), Image.BICUBIC, box=(max(0, x - p / 2), y - p / 2, min(1080, x + (b["w"] + .5) * p), y + (b["h"] + .5) * p))

with ThreadPoolExecutor(4) as pool: real = {n: i for n, i in zip(a.level, pool.map(game, a.level)) if i}
js = f"""import {{svg}} from '{HERE}/theme/board.js'; import {{readFileSync}} from 'node:fs';
const d = JSON.parse(readFileSync('{HERE}/data/levels.json')); let y = 0;
for (const n of {json.dumps(list(real))}) {{ const b = d[n].board, w = b.w + 1, h = b.h + 1;
  console.log(svg(b, {{kind: d[n].kind, id: 'L' + n}}).replace(/viewBox="[^"]*"/, `viewBox="-50 -50 ${{w * 100}} ${{h * 100}}" style="position:absolute;left:0;top:${{y}}px;width:${{w * {S}}}px;height:${{h * {S}}}px;max-height:none"`)); y += h * {S}; }}"""
body = subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True, check=True).stdout
high, wide = sum(i.height for i in real.values()), max(i.width for i in real.values())
with tempfile.TemporaryDirectory() as t:
    page, shot = pathlib.Path(t) / "p.html", pathlib.Path(t) / "s.png"
    # Pictures are served as img/cats/... by build.py; here they come straight from images/.
    page.write_text(f'<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400..700&display=block"><style>{(HERE / "theme/style.css").read_text()}</style><body style="margin:0;background:#a9d6fb">{body.replace(chr(34) + "img/cats/", chr(34) + f"file://{HERE}/images/cats/")}')
    subprocess.run(["google-chrome-stable", "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", f"--user-data-dir={t}/c", f"--window-size={max(wide, 500)},{high}", "--virtual-time-budget=4000", f"--screenshot={shot}", f"file://{page}"], capture_output=True, timeout=60, check=True)
    ours = Image.open(shot).convert("RGB")
sheet = Image.new("RGB", (2 * wide + 12, high), "white"); y = 0
for n, r in real.items():
    o = ours.crop((0, y, r.width, y + r.height)); sheet.paste(r, (0, y)); sheet.paste(o, (wide + 12, y)); y += r.height
    d = np.abs(np.asarray(r, float) - np.asarray(o, float))[S // 2:-S // 2, S // 2:-S // 2].mean()
    print(f"level {n}: {d:.1f}")
sheet.save(a.o)
