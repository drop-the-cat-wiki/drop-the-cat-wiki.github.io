#!/usr/bin/env python3
"""Builds the wiki: content/ + data/ + theme/ -> docs/.   build.py new pieces "Mouse"  starts a new entry.
Stops with a list if a link, a picture or a board is wrong, and then leaves the last good site alone."""
import hashlib, html, json, pathlib, re, subprocess, sys
import markdown, yaml
from PIL import Image
HERE = pathlib.Path(__file__).resolve().parent
SITE, PICTURES = HERE / "docs", HERE.parent / "wiki/images"
TYPES = yaml.safe_load((HERE / "types.yaml").read_text())
INK = {"w": ("#ffffff", "#5b7681", "#92a9b1", "#3c4a4f"), "b": ("#54a9e8", "#0e4675", "#1f69a5", "#07294a"), "g": ("#b9e926", "#3f6900", "#5c9410", "#1f3806"), "p": ("#ffa3db", "#8c1859", "#a92068", "#430a28"),
       "y": ("#ffdb62", "#8f5c00", "#c98604", "#583600"), "u": ("#cb90ff", "#561a80", "#7a33a8", "#2c0c44"), "o": ("#f8a540", "#6d3511", "#b65a17", "#3f1c06"), "r": ("#ff7b82", "#821722", "#a3202c", "#3a070c")}
esc = html.escape
errors = []
slug = lambda t: re.sub(r"[^a-z0-9]+", "-", html.unescape(t).lower()).strip("-")

if sys.argv[1:2] == ["new"]:
    kind, title = sys.argv[2], sys.argv[3]
    f = HERE / "content" / kind / f"{slug(title)}.md"
    if kind not in TYPES: sys.exit(f"no such kind: {kind}. There are: {', '.join(TYPES)}")
    if f.exists(): sys.exit(f"{f} is there already")
    facts = "".join(f"  {k}: \n" for k in TYPES[kind]["facts"])
    f.write_text(f"---\ntitle: {title}\nicon: {slug(title)}\nlevel: \nsummary: One sentence that says what it is.\nsays: \nfacts:\n{facts}---\n**{title}** is …\n\n## How it works\n\n- \n\n## Tips\n\n:::tip\n…\n:::\n")
    sys.exit(f"wrote {f}")

# ---------- boards ----------
def board_of(spec, where):
    """A board from a small map. Letters are colours: lower case cats, upper case holes. . floor, # wall, ~ sand, % scratcher.
    `set` adds the rest, one thing a line: see README.md."""
    rows = spec["map"].strip("\n").split("\n"); w = max(map(len, rows)); rows = [r.ljust(w, "#") for r in rows]
    b = {"w": w, "h": len(rows), "walls": [], "cats": [], "holes": [], "boxes": [], "ties": []}
    seen = set()
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            if ch == "#": b["walls"].append([r, c])
            elif ch.islower(): b["cats"].append({"r": r, "c": c, "k": ch})
            elif (ch.isupper() or ch in "~%=") and (r, c) not in seen:
                shape, todo = [], [(r, c)]
                while todo:
                    p = todo.pop()
                    if p in seen or not (0 <= p[0] < len(rows) and 0 <= p[1] < w) or rows[p[0]][p[1]] != ch: continue
                    seen.add(p); shape.append(p); todo += [(p[0] + 1, p[1]), (p[0] - 1, p[1]), (p[0], p[1] + 1), (p[0], p[1] - 1)]
                r0, c0 = min(p[0] for p in shape), min(p[1] for p in shape)
                b["holes"].append({"r": r0, "c": c0, "cells": sorted([p[0] - r0, p[1] - c0] for p in shape), "k": "w" if ch in "~%=" else ch.lower(), **({"sand": True} if ch == "~" else {"hands": 1} if ch == "%" else {"sand": True, "rope": {"key": "w", "n": 1}} if ch == "=" else {})})
    at = lambda t: [int(v) for v in t.split(",")]
    hole = lambda t: next(i for i, h in enumerate(b["holes"]) if [at(t)[0] - h["r"], at(t)[1] - h["c"]] in h["cells"])
    def cats(words):
        q = []
        for x in words: q.append({"k": x[0] + ("*" if "*" in x else ""), **({"key": x[x.index("+") + 1]} if "+" in x else {})})
        return q
    for line in spec.get("set", []):
        what, place, *rest = line.split()
        try:
            if what == "hole":
                h = b["holes"][hole(place)]
                if rest[0] == "axis": h["axis"] = rest[1]
                elif rest[0] == "need": h["need"] = int(rest[1])
                elif rest[0] == "layer": h.setdefault("layers", []).append({"k": rest[1], **({"need": int(rest[2])} if rest[2:] else {})})
                elif rest[0] == "lock": h["lock"] = {"key": rest[1], "n": int(rest[2])}
                elif rest[0] == "rope": h["rope"] = {"key": rest[1], "n": int(rest[2])}
                elif rest[0] in ("ice", "hands"): h[rest[0]] = int(rest[1])
                elif rest[0] == "gate": h["gates"] = h.get("gates", []) + [[y, x, rest[1]] for y, x in h["cells"] if [y + {"up": -1, "down": 1}.get(rest[1], 0), x + {"left": -1, "right": 1}.get(rest[1], 0)] not in h["cells"]]
                elif rest[0] == "star": h["k"] += "*"
            elif what == "cat":
                q = next(q for q in b["cats"] if [q["r"], q["c"]] == at(place))
                if rest[0] == "star": q["k"] += "*"
                elif rest[0] == "key": q["key"] = rest[1]
                elif rest[0] == "scissors": q["cut"] = rest[1]
                elif rest[0] == "angry": q["angry"] = int(rest[1])
            elif what == "box": b["boxes"].append({"r": at(place)[0], "c": at(place)[1], "dir": rest[0], "queue": cats(rest[1:])})
            elif what == "tower": b["boxes"].append({"r": at(place)[0], "c": at(place)[1], "tower": True, "queue": cats(rest)})
            elif what == "tie": b["ties"].append([hole(place), hole(rest[0])])
            else: raise ValueError(what)
        except Exception as e: errors.append(f"{where}: cannot read the line '{line}' ({e!r})")
    return b

# ---------- entries ----------
class Entry: pass
entries, order = {}, {t: [] for t in TYPES}
for kind in TYPES:
    for f in sorted((HERE / "content" / kind).glob("*.md")):
        text = f.read_text()
        m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
        if not m: errors.append(f"{f.name}: no front matter"); continue
        try: head = yaml.safe_load(m[1])
        except yaml.YAMLError as x: errors.append(f"{f.name}: {x}"); continue
        e = Entry(); e.kind, e.slug, e.head, e.body, e.file = kind, f.stem, head, m[2], f"{kind}/{f.name}"
        e.title, e.level, e.summary = str(head.get("title", f.stem)), head.get("level"), head.get("summary") or ""
        for need in ("title", "summary"):
            if not head.get(need): errors.append(f"{e.file}: no {need}")
        if not isinstance(e.level, (int, type(None))): errors.append(f"{e.file}: level must be a plain number, not {e.level!r}"); e.level = None
        if e.slug in entries: errors.append(f"{e.file}: there is another {e.slug}")
        entries[e.slug] = e; order[kind].append(e)
    order[kind].sort(key=lambda e: (e.head.get("order", 50), e.level or 999, e.title))

levels = {int(n): l for n, l in json.loads((HERE / "data/levels.json").read_text()).items()}
def pieces(l):
    b, s = l["board"], set()
    for h in b["holes"]:
        for name, on in (("rope", h.get("rope")), ("sand", h.get("sand") and not h.get("rope")), ("scratcher", h.get("hands")), ("cat-gate", h.get("gates")), ("axis-lock", h.get("axis")), ("layer", h.get("layers")), ("ice-hole", h.get("ice")), ("key-and-lock", h.get("lock")), ("star", "*" in h["k"])):
            if on: s.add(name)
    if b["ties"]: s.add("combined")
    if any(q.get("tower") for q in b["boxes"]): s.add("cat-tower")
    if any(not q.get("tower") for q in b["boxes"]): s.add("box")
    if any(q.get("angry") for q in b["cats"]): s.add("angry-cat")
    return s
for n, l in levels.items():
    b = l["board"]
    l["pieces"] = [e.slug for e in order["pieces"] if e.slug in pieces(l)]
    l["cats"] = len(b["cats"]) + sum(len(q["queue"]) for q in b["boxes"]); l["holes"] = sum(not h.get("sand") for h in b["holes"])
top = max(levels)

# ---------- drawing, in one go through node ----------
jobs = {"draw": {}, "check": {}, "solved": {n: l for n, l in levels.items() if "solution" in l}}
for e in entries.values():
    if art := e.head.get("art"): jobs["draw"]["art-" + e.slug] = {"board": board_of(art, e.file), "bare": True}
    if demo := e.head.get("demo"):
        e.demo = board_of(demo, e.file); jobs["check"][e.slug] = {"board": e.demo, "tool": demo.get("tool")}
HERO = yaml.safe_load((HERE / "content/main-page.yaml").read_text())
HERO["intro"] = HERO["intro"].format(solved=sum("solution" in l for l in levels.values()))
hero = board_of(HERO["demo"], "main-page.yaml"); jobs["check"]["main page"] = {"board": hero}
for k in "wknbrpugyo": jobs["draw"]["cat-" + k] = {"board": {"w": 1, "h": 1, "walls": [], "cats": [{"r": 0, "c": 0, "k": k}], "holes": [], "boxes": [], "ties": []}, "bare": True}
run = subprocess.run(["node", HERE / "tools/render.mjs"], input=json.dumps(jobs), capture_output=True, text=True)
if run.returncode: sys.exit(run.stderr[-1500:])
drawn = json.loads(run.stdout)
errors += [f"the board of {k}: {v}" for k, v in drawn["check"].items() if v]

# ---------- words ----------
files = {}  # what goes into docs/, besides the pages
for k, s in drawn["draw"].items(): files[f"img/{k}.svg"] = s.encode()
for f in (HERE / "images/cats").glob("*.webp"): files[f"img/cats/{f.name}"] = f.read_bytes()
def icon_of(e):
    if "art" in e.head: return f"img/art-{e.slug}.svg"
    for end in ("svg", "webp"):
        f = HERE / f"images/icons/{e.head.get('icon', e.slug)}.{end}"
        if f.exists(): files[f"img/icon-{f.name}"] = f.read_bytes(); return f"img/icon-{f.name}"
    errors.append(f"{e.file}: no icon {e.head.get('icon', e.slug)} in images/icons, and no art"); return ""
for e in entries.values(): e.icon = icon_of(e)
def img(src, size=28, cls="i"): return f'<img class="{cls}" src="{src}" alt="" width="{size}" height="{size}" loading="lazy">'
sizes = {}
def picture(name, where):
    if name not in sizes:
        own, src = next((f for f in (HERE / "images").glob(f"{name}.*")), None), PICTURES / f"{name}.png"
        if not own:
            if not src.exists(): errors.append(f"{where}: no picture {name}"); return "", 0, 0
            im = Image.open(src).convert("RGB"); im.thumbnail((900, 900)); own = HERE / f"images/{name}.webp"; im.save(own, quality=84)
        with Image.open(own) as im: sizes[name] = (f"img/{own.name}", *im.size)
        files[f"img/{own.name}"] = own.read_bytes()
    return sizes[name]
def link(target, text, where, icon=True):
    target, _, part = target.partition("#")
    if m := re.fullmatch(r"level (\d+)", target.lower()):
        if int(m[1]) not in levels: return esc(text or target)
        return f'<a class="lv" href="level-{m[1]}.html">{esc(text or "level " + m[1])}</a>'
    if target == "levels": return f'<a href="levels.html">{esc(text or "level list")}</a>'
    s = slug(target); e = entries.get(s)
    if not e: errors.append(f"{where}: link to '{target}', which is no entry"); return esc(text or target)
    if part and slug(part) not in {slug(re.sub(r"[*`]", "", h)) for h in re.findall(r"^##+ (.+)", e.body, re.M)}: errors.append(f"{where}: {s} has no section '{part}'")
    return f'<a href="{s}.html{"#" + slug(part) if part else ""}" title="{esc(e.summary)}">{img(e.icon, 22) if icon else ""}{esc(text or e.title)}</a>'
def inline(text, where, icon=True):
    first = set()
    def one(m):
        t = m[1].partition("#")[0]; show = icon and t not in first; first.add(t)
        e = entries.get(slug(t)); text = m[2]
        # "a hole", not "a Hole": things that are no names are written small inside a sentence.
        if e and not text and e.head.get("common") and re.search(r"[a-z0-9,)] $", m.string[max(0, m.start() - 3):m.start()]): text = e.title.lower()
        return link(m[1], text, where, show)
    return re.sub(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]", one, text)
CATNAMES = {"w": "White", "k": "Black", "n": "Dark blue", "b": "Light blue", "r": "Red", "p": "Pink", "u": "Purple", "g": "Green", "y": "Yellow", "o": "Orange"}
CALL = {"tip": "Tip", "warning": "Watch out", "unknown": "Still frozen: nobody knows yet", "cost": "This costs something"}
# The lists on the page of sprites and sounds. They are made from the files, so a new picture is on the page at once.
def shelf(items): return '<div class="sprites">' + "".join(f'<a href="{src}">{img(src, 84, "")}<span>{esc(name)}</span></a>' for src, name in items) + "</div>"
def sprites(group, where):
    if group in TYPES: return shelf((e.icon, e.title) for e in order[group])
    cats = {f.stem for f in (HERE / "images/cats").glob("*.webp")}
    if group == "star": return shelf([("img/cats/star.webp", "Star")])
    found = [(f"img/cats/{n}.webp", name) for k, name in CATNAMES.items() if (n := k if group == "sitting" else f"{group}-{k}") in cats]
    if not found: errors.append(f"{where}: no sprites '{group}'")
    return shelf(found)
def sounds():
    rows = re.findall(r"^  (\w+): \['([^']+)', '([^']+)'\],$", (HERE / "theme/sound.js").read_text(), re.M)
    return '<ul class="sounds">' + "".join(f'<li><button data-sound="{k}" aria-label="Play: {esc(a)}">Play</button><span><b>{esc(a)}</b><br>{esc(b)}</span></li>' for k, a, b in rows) + "</ul>"
def article(text, where):
    toc = []
    def head(m):
        level, t = len(m[1]), m[2].strip(); i = slug(re.sub(r"[*`]", "", t))
        if level == 2: toc.append((i, re.sub(r"[*`]", "", t)))
        return f'<h{level} id="{i}">{t}</h{level}>'
    text = re.sub(r"^(##+) (.+)$", head, text, flags=re.M)
    def call(m):
        if m[1] not in CALL: errors.append(f"{where}: no callout '{m[1]}'"); return m[2]
        return f'\n<aside class="call {m[1]}" markdown="1">\n<b class="tag">{CALL[m[1]]}</b>\n\n{m[2].strip()}\n\n</aside>\n'
    text = re.sub(r"^:::(\w+)\n(.*?)^:::$", call, text, flags=re.M | re.S)
    def fig(m):
        src, w, h = picture(m[2], where)
        return f'<figure class="{"wide" if w > h * 1.3 else "tall" if h > w * 1.1 else ""}"><img src="{src}" width="{w}" height="{h}" alt="{esc(m[1])}" loading="lazy"><figcaption>{esc(m[1])}</figcaption></figure>'
    text = text.replace("{{cats}}", '<div class="gallery">' + "".join(f'<figure><img src="img/cat-{k}.svg" alt="" width="110" height="110"><figcaption>{n}</figcaption></figure>' for k, n in CATNAMES.items()) + "</div>")
    text = re.sub(r"^\{\{(sprites|sounds)(?: ([\w-]+))?\}\}$", lambda m: sprites(m[2], where) if m[1] == "sprites" else sounds(), text, flags=re.M)
    text = re.sub(r"^!\[([^\]]*)\]\(([\w-]+)\)$", fig, text, flags=re.M)
    # A | inside a [[link|text]] would end a table cell.
    out = markdown.markdown(re.sub(r"\[\[([^\]]+)\]\]", lambda m: "[[" + m[1].replace("|", "\x01") + "]]", text), extensions=["tables", "md_in_html", "sane_lists"]).replace("\x01", "|")
    out = inline(out, where)
    return out.replace("<table>", '<div class="scroll"><table>').replace("</table>", "</table></div>"), toc

# ---------- pages ----------
def tint(k): f, l, t, d = INK[k]; return f"--fur:{f};--line:{l};--top:{t};--deep:{d}"
def tile(e): return f'<a class="tile" href="{e.slug}.html" title="{esc(e.summary)}">{img(e.icon, 76, "")}<span>{esc(e.title)}</span>{f"<small>Level {e.level}</small>" if e.level else ""}</a>'
def nav(here):
    out = f'<a class="top" href="index.html"{" aria-current=page" if here == "index" else ""}>Main page</a><a class="top" href="levels.html"{" aria-current=page" if here == "levels" else ""}>All levels</a>'
    for t, d in TYPES.items():
        inside = here in (t, *(e.slug for e in order[t]))
        out += f'<details style="{tint(d["colour"])}"{" open" if inside else ""}><summary>{esc(d["title"])}<b class="badge">{len(order[t])}</b></summary>' + "".join(f'<a href="{e.slug}.html"{" aria-current=page" if e.slug == here else ""}>{img(e.icon, 24)}{esc(e.title)}</a>' for e in order[t]) + "</details>"
    return out
CATS = "".join(f'<img src="img/cat-{k}.svg" alt="" width="54" height="54" loading="lazy">' for k in "wobugkrypn")
def page(name, title, body, here=None, about="", scripts=""):
    full = f"{title} | Drop the Cat Wiki" if name != "index" else "Drop the Cat Wiki"
    PAGES[f"{name}.html"] = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{esc(full)}</title>
<meta name="description" content="{esc(about)}"><link rel="icon" href="img/cat-o.svg"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:ital,wght@0,400;0,700;0,800;1,400&display=swap"><link rel="stylesheet" href="style.css"></head>
<body><a class="skip" href="#main">Skip to the page</a><div class="sky" aria-hidden="true"></div>
<header><a class="logo" href="index.html" aria-label="Drop the Cat Wiki, main page"><svg viewBox="0 0 150 104" aria-hidden="true"><path d="M8 104C2 60 14 40 24 34L20 8Q22 2 28 6L50 24Q75 18 98 24L120 4Q127 1 128 8L126 36C140 46 150 70 148 104Z" fill="#54a9e8" stroke="#0e4675" stroke-width="5" stroke-linejoin="round"/><path d="M28 15 43 27 29 36ZM120 14 105 27 120 36Z" fill="#dbf0fc"/><path d="M74 22V36M62 23 65 34M86 23 83 34" stroke="#2b7dbd" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="60" r="6" fill="#0e4675"/><circle cx="98" cy="60" r="6" fill="#0e4675"/><path d="M62 68Q68 76 74 68 80 76 86 68" fill="none" stroke="#0e4675" stroke-width="4.500" stroke-linecap="round"/></svg><span>Drop the Cat <i>Wiki</i></span></a>
<form class="plate" id="jump"><label for="lv">Level</label><input id="lv" inputmode="numeric" autocomplete="off" placeholder="1–{top}" aria-label="Go to level"><button>Go</button></form>
<div class="find"><input id="q" type="search" placeholder="Search the wiki" aria-label="Search the wiki" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="hits"><div id="hits" role="listbox"></div></div>
<button id="sound" aria-label="Sound" aria-pressed="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9.500V14.500H7L12 19V5L7 9.500Z" fill="currentColor"/><path class="waves" d="M15.500 9Q17.500 12 15.500 15M18.500 6Q22.500 12 18.500 18"/><path class="cross" d="M16 9.500 21 14.500M21 9.500 16 14.500"/></svg></button></header>
<div class="cols"><nav aria-label="Wiki"><details class="menu" open><summary>Menu</summary>{nav(here or name)}</details></nav><main id="main">{body}</main></div>
<footer><div class="row" aria-hidden="true">{CATS}</div><div class="wall"><p>A fan-made guide to <b>Drop the Cat</b>. Not made by or connected with ACTIONFIT, who own the game and its art.</p><p>Written for Android version 1.13.69, December 2026. Covers levels up to {top}.</p></div></footer>
<script src="index.js"></script><script src="sound.js"></script><script src="board.js"></script><script src="site.js"></script>{scripts}</body></html>"""
PAGES = {}
data = lambda v: json.dumps(v, separators=(",", ":"), ensure_ascii=False).replace("<", "\\u003c")
def play(board, demo):
    tool = demo.get("tool")
    return f'<section class="demo" data-board="{esc(data(board))}"{f" data-tool={tool}" if tool else ""}><div class="stage"></div><div class="side"><h2 class="try">Try it</h2><p class="hint" aria-live="polite">{inline(esc(demo.get("text", "")), "demo", False)}</p><div class="buttons">' + (f'<button class="go use">{img(entries[tool].icon, 34)}Use {esc(entries[tool].title)}</button>' if tool else "") + '<button class="again">Start again</button></div></div></section>'
def yarn(e, way, href, name, k):
    return f'<a class="yarn {way}" href="{href}" style="{tint(k)}"><svg viewBox="0 0 60 60" aria-hidden="true"><path d="{"M44 46Q52 60 60 50" if way == "next" else "M16 46Q8 60 0 50"}" fill="none" stroke="var(--line)" stroke-width="3"/><circle cx="30" cy="28" r="23" fill="var(--fur)" stroke="var(--line)" stroke-width="4"/><path d="M12 18Q30 8 48 18M8 30Q30 18 52 30M12 42Q30 28 48 42" fill="none" stroke="var(--line)" stroke-width="2.500" opacity=".55"/></svg><span><small>{"Next" if way == "next" else "Before"}</small>{esc(name)}</span></a>'
def plate(n): l = levels[n]; return f'<a class="lp {slug(l["kind"])}" href="level-{n}.html" title="Level {n}{", " + l["kind"] if l["kind"] else ""}">{n}</a>'

for e in entries.values():
    t = TYPES[e.kind]; body, toc = article(e.body, e.file)
    pic = ""
    if e.head.get("picture"):
        src, w, h = picture(e.head["picture"], e.file); text = e.head.get("picture_text", "")
        pic = f'<a href="{src}"><img src="{src}" width="{w}" height="{h}" alt="{esc(text or e.title)}"></a>' + (f"<small>{esc(text)}</small>" if text else "")
    rows = dict(e.head.get("facts") or {})
    if e.level and "Opens" not in rows: rows = {"First seen": f"[[level {e.level}]]" if e.level in levels else f"Level {e.level}", **rows}
    mine = [n for n in levels if e.slug in levels[n]["pieces"]]
    if mine: rows["Levels with it"] = f"{len(mine)} of {len(levels)}"
    facts = "".join(f"<dt>{esc(str(k))}</dt><dd>{inline(esc(str(v)), e.file)}</dd>" for k, v in ((k, {True: "Yes", False: "No"}[v] if isinstance(v, bool) else v) for k, v in rows.items()) if v is not None)
    says = f'<blockquote>{esc(e.head["says"])}<cite>The game</cite></blockquote>' if e.head.get("says") else ""
    box = f'<aside class="info"><h2>{esc(e.title)}</h2><div class="art">{img(e.icon, 128, "")}</div>{says}{f"<dl>{facts}</dl>" if facts else ""}{f"<div class=pic>{pic}</div>" if pic else ""}</aside>'
    if len(toc) + bool(mine) > 3: contents = '<div class="toc"><b>On this page</b>' + "".join(f'<a href="#{i}">{t2}</a>' for i, t2 in toc + ([("levels-with-it", "Levels with it")] if mine else [])) + "</div>"
    else: contents = ""
    lead, _, rest = body.partition("<h2")
    demo = play(e.demo, e.head["demo"]) if "demo" in e.head else ""
    where = f'<h2 id="levels-with-it">Levels with it</h2><p>{esc(e.title)} is on {len(mine)} of the {len(levels)} levels in this wiki. Purple is Hard, red is Super Hard.</p><div class="plates">{"".join(plate(n) for n in mine)}</div>' if mine else ""
    group = order[e.kind]; i = group.index(e)
    ends = (yarn(e, "back", group[i - 1].slug + ".html", group[i - 1].title, t["colour"]) if i else "<span></span>") + (yarn(e, "next", group[i + 1].slug + ".html", group[i + 1].title, t["colour"]) if i + 1 < len(group) else "")
    box2 = f'<section class="navbox"><h2><a href="{e.kind}.html">{esc(t["title"])}</a><b class="badge">{len(group)}</b></h2><div>' + "".join(f'<a href="{o.slug}.html"{" aria-current=page" if o is e else ""}>{img(o.icon, 26)}{esc(o.title)}</a>' for o in group) + "</div></section>"
    page(e.slug, e.title, f'<article class="{e.kind}" style="{tint(t["colour"])}"><p class="crumb"><a href="index.html">Main page</a> › <a href="{e.kind}.html">{esc(t["title"])}</a></p><h1>{esc(e.title)}</h1>{box}<div class="lead">{lead}</div>{contents}{demo}{"<h2" + rest if rest else ""}{where}<div class="ends">{ends}</div>{box2}</article>', about=e.summary)

def section(t, link_title=True):
    d = TYPES[t]
    return f'<section class="hole" style="{tint(d["colour"])}"><h2><a href="{t}.html">{esc(d["title"])}</a><b class="badge" title="{len(order[t])} entries">{len(order[t])}</b></h2><p>{esc(d["intro"])}</p><div class="floor">{"".join(map(tile, order[t]))}</div></section>'
for t, d in TYPES.items():
    rows = "".join(f'<a class="line" href="{e.slug}.html">{img(e.icon, 64, "")}<span><b>{esc(e.title)}</b>{esc(e.summary)}</span>{f"<small>Level {e.level}</small>" if e.level else ""}</a>' for e in order[t])
    page(t, d["title"], f'<article style="{tint(d["colour"])}"><p class="crumb"><a href="index.html">Main page</a></p><h1>{esc(d["title"])}</h1><p class="lead">{esc(d["intro"])}</p><div class="lines">{rows}</div></article>', about=d["intro"])

road = sorted((e for e in entries.values() if e.level), key=lambda e: e.level)
stops = "".join(f'<a class="stop" href="{e.slug}.html" title="{esc(e.summary)}" style="{tint(TYPES[e.kind]["colour"])}">{img(e.icon, 58, "")}<b>{e.level}</b><span>{esc(e.title)}</span></a>' for e in road)
page("index", "Main page", f"""<div class="hero"><div class="say"><h1>Drag the holes.<br>Drop the cats.</h1><p>{esc(HERO["intro"])}</p>
<form class="stuck" id="stuck"><label for="lv2">Stuck on a level?</label><span><input id="lv2" inputmode="numeric" autocomplete="off" placeholder="Level number"><button class="go">Show me</button></span><small>Type its number to see the board and the solution.</small></form>
<p class="more"><a href="how-to-play.html">New here? Learn to play</a><a href="levels.html">Browse all levels</a></p></div>{play(hero, HERO["demo"])}</div>
{section("pieces")}<section class="road"><h2>What unlocks when</h2><p>Follow the yarn. Every stop is a level where the game adds something.</p><div class="scroll" tabindex="0" aria-label="Unlocks by level"><div class="track">{stops}</div></div></section>
{section("boosters")}{section("events")}{section("items")}{section("guides")}""", about=HERO["intro"])

chips = "".join(f'<button data-piece="{e.slug}" aria-pressed="false">{img(e.icon, 28)}{esc(e.title)}</button>' for e in order["pieces"] if any(e.slug in l["pieces"] for l in levels.values()))
grid = "".join(f'<a class="lp {slug(l["kind"])}" href="level-{n}.html" data-p="{" ".join(l["pieces"])}" data-k="{l["kind"] or "Normal"}">{n}<small>{l["time"]}</small></a>' for n, l in sorted(levels.items()))
page("levels", "All levels", f"""<article style="{tint("o")}"><p class="crumb"><a href="index.html">Main page</a></p><h1>All levels</h1><p class="lead">Every level has its board, its time limit and, for {sum("solution" in l for l in levels.values())} of {len(levels)}, a solution you can step through.</p>
<div class="filter"><div class="kinds"><button data-kind="Normal" aria-pressed="false" class="lp">Normal</button><button data-kind="Hard" aria-pressed="false" class="lp hard">Hard</button><button data-kind="Super Hard" aria-pressed="false" class="lp super-hard">Super Hard</button></div><div class="chips">{chips}</div><p id="count" aria-live="polite">Pick a kind or a piece to narrow the list. The small number is the time limit.</p></div><div class="plates big" id="grid">{grid}</div>
<h2 id="kinds">Three kinds of level</h2><p>The colour of the board tells you the kind. The rules are the same, and so is the pay: 40 coins a win.</p><div class="scroll"><table><tr><th></th><th>Normal</th><th>Hard</th><th>Super Hard</th></tr><tr><th>Board and sky</th><td>Blue</td><td>Purple</td><td>Pink</td></tr><tr><th>Button on the home screen</th><td>Green</td><td>Purple</td><td>Red, with a skull</td></tr><tr><th>First one</th><td>Level 1</td><td>{plate(min(n for n in levels if levels[n]["kind"] == "Hard"))}</td><td>{plate(min(n for n in levels if levels[n]["kind"] == "Super Hard"))}</td></tr><tr><th>How many</th>{"".join(f"<td>{sum(l['kind'] == k for l in levels.values())}</td>" for k in ("", "Hard", "Super Hard"))}</tr></table></div></article>""", about="Every level of Drop the Cat with its board and a step-by-step solution.")

nums = sorted(levels)
for i, n in enumerate(nums):
    l = levels[n]; b = l["board"]; k = l["kind"]; unknown = any(not c["k"] for q in b["boxes"] for c in q["queue"])
    rows = {"Kind": k or "Normal", "Time limit": l["time"] or "Not noted yet", "Board": f'{b["w"]} × {b["h"]}', "Holes": l["holes"], "Cats": l["cats"]}
    if "solution" in l: rows["Solution"] = f'{len(l["solution"])} drags'
    facts = "".join(f"<dt>{a}</dt><dd>{v}</dd>" for a, v in rows.items()) + (f'<dt>Pieces</dt><dd class="has">{"".join(link(p, None, f"level {n}") for p in l["pieces"])}</dd>' if l["pieces"] else "")
    note = '<aside class="call unknown"><b class="tag">The boxes are a guess</b><p>Some cats on this level wait where nobody can see them, and their order here is worked out, not seen. If a different cat comes up in your game, press Pause and find the nearest matching step.</p></aside>' if l.get("guess") else ""
    boss = '<aside class="call unknown"><b class="tag">Still frozen: no solution yet</b><p>' + ("Some cats in the boxes are not known yet, so this board cannot be finished." if unknown else "The board is here to practise on.") + '</p></aside>' if "solution" not in l else ""
    ends = (yarn(None, "back", f"level-{nums[i-1]}.html", f"Level {nums[i-1]}", "o") if i else "<span></span>") + (yarn(None, "next", f"level-{nums[i+1]}.html", f"Level {nums[i+1]}", "o") if i + 1 < len(nums) else "")
    page(f"level-{n}", f"Level {n}", f"""<article class="level {slug(k)}" style="{tint("o")}"><p class="crumb"><a href="index.html">Main page</a> › <a href="levels.html">All levels</a></p><h1>Level {n}{f' <em class="lp {slug(k)}">{k}</em>' if k else ""}</h1>
<div class="solve" id="solve"><div class="stage"></div><div class="side"><div class="steps"><p class="now" id="now" aria-live="polite"></p><div class="buttons"><button id="back">Back</button><button id="run" class="go">Play</button><button id="next">Next</button></div><input id="at" type="range" min="0" value="0" aria-label="Step"></div><button id="mine">Try it yourself</button><dl>{facts}</dl></div></div>{note}{boss}<ol class="list" id="list"></ol><div class="ends">{ends}</div></article>""", here="levels", about=f"Level {n} of Drop the Cat: the board, the time limit and a step-by-step solution.",
         scripts=f"<script>level({data({'board': b, 'kind': k, 'solution': l.get('solution')})})</script>")

if errors: sys.exit("NOT BUILT\n" + "\n".join(dict.fromkeys(errors)))
index = [[e.title, e.slug, e.icon, TYPES[e.kind]["one"], e.summary, " ".join(e.head.get("also", []))] for e in entries.values()] + [[d["title"], t, "", "Section", d["intro"], ""] for t, d in TYPES.items()]
code = (HERE / "theme/board.js").read_text()
files["index.js"] = f"const INDEX={data(index)},LEVELS={data(nums)};".encode()
# Classic scripts, so that the pages also work when opened from a folder.
files["board.js"] = ("{" + re.sub(r"^export ", "", code, flags=re.M) + "\nObject.assign(window,{Game,Player,NAMES})}").encode()
files["sound.js"] = ("{" + re.sub(r"^export ", "", (HERE / "theme/sound.js").read_text(), flags=re.M) + "\nObject.assign(window,{sound,play})}").encode()
for f in ("style.css", "site.js"): files[f] = (HERE / "theme" / f).read_bytes()
files |= {k: v.encode() for k, v in PAGES.items()}
# Browsers keep files for a while. A stamp made from what is in a file goes behind its address, so a changed file is fetched at once.
def stamp(*names): return "?v=" + hashlib.md5(b"".join(files[n] for n in names)).hexdigest()[:8]
def stamped(text):
    text = re.sub(r"img/[\w./-]+\.(?:svg|webp)", lambda m: m[0] + stamp(m[0]) if m[0] in files else m[0], text)
    # Names that the scripts put together themselves: one stamp for all they can mean.
    return re.sub(r"(img/[\w/-]+)\$\{[^}]+\}\.(\w+)", lambda m: m[0] + stamp(*sorted(n for n in files if n.startswith(m[1]) and n.endswith(m[2]))), text)
for name in ("index.js", "board.js", "site.js", "style.css"): files[name] = stamped(files[name].decode()).encode()
for name in PAGES: files[name] = re.sub(r'(?<=")(?:index\.js|board\.js|sound\.js|site\.js|style\.css)(?=")', lambda m: m[0] + stamp(m[0]), stamped(files[name].decode())).encode()
files[".nojekyll"] = b""  # GitHub Pages serves docs/ as it is
SITE.mkdir(exist_ok=True); (SITE / "img/cats").mkdir(parents=True, exist_ok=True)
for name, body in files.items():
    f = SITE / name
    if not f.exists() or f.read_bytes() != body: f.write_bytes(body)
for f in [*SITE.glob("*.*"), *(SITE / "img").rglob("*.*")]:
    if str(f.relative_to(SITE)) not in files: f.unlink()
print(f"built {len(PAGES)} pages: {len(entries)} entries, {len(levels)} levels, {sum(map(len, files.values())) / 1e6:.1f} MB")
