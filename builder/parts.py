"""Small pieces of HTML that several pages share."""
import json
from html import escape

from .site import TYPES, slug

# The four colours of a heading, badge or box in a cat's colour: rim, outline, top, bottom.
# Darker inside than the holes on the boards (theme/board/constants.js), because white text stands on them.
TINTS = {
    "w": ("#ffffff", "#5b7681", "#92a9b1", "#3c4a4f"),
    "b": ("#54a9e8", "#0e4675", "#1f69a5", "#07294a"),
    "g": ("#b9e926", "#3f6900", "#5c9410", "#1f3806"),
    "p": ("#ffa3db", "#8c1859", "#a92068", "#430a28"),
    "y": ("#ffdb62", "#8f5c00", "#c98604", "#583600"),
    "u": ("#cb90ff", "#561a80", "#7a33a8", "#2c0c44"),
    "o": ("#f8a540", "#6d3511", "#b65a17", "#3f1c06"),
    "r": ("#ff7b82", "#821722", "#a3202c", "#3a070c"),
}


def tint(k):
    fur, line, top, deep = TINTS[k]
    return f"--fur:{fur};--line:{line};--top:{top};--deep:{deep}"


def tint_of(kind):
    return tint(TYPES[kind]["colour"])


def data(value):
    """JSON that can stand inside a <script>."""
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False).replace("<", "\\u003c")


def img(src, size=28, cls="i"):
    return f'<img class="{cls}" src="{src}" alt="" width="{size}" height="{size}" loading="lazy">'


def current(yes):
    return " aria-current=page" if yes else ""


def crumbs(*trail):
    """Links to the pages above this one: (address, title), ..."""
    path = [("index.html", "Main page"), *trail]
    return '<p class="crumb">' + " › ".join(f'<a href="{a}">{escape(t)}</a>' for a, t in path) + "</p>"


def yarn(way, address, title, k):
    """The link to the page before ("back") or after ("next") this one."""
    thread = "M44 46Q52 60 60 50" if way == "next" else "M16 46Q8 60 0 50"
    ball = f'<svg viewBox="0 0 60 60" aria-hidden="true"><path d="{thread}" fill="none" stroke="var(--line)" stroke-width="3"/><circle cx="30" cy="28" r="23" fill="var(--fur)" stroke="var(--line)" stroke-width="4"/><path d="M12 18Q30 8 48 18M8 30Q30 18 52 30M12 42Q30 28 48 42" fill="none" stroke="var(--line)" stroke-width="2.500" opacity=".55"/></svg>'
    return f'<a class="yarn {way}" href="{address}" style="{tint(k)}">{ball}<span><small>{"Next" if way == "next" else "Before"}</small>{escape(title)}</span></a>'


def neighbours(items, i, k):
    """Links to both neighbours of items[i]; items are (address, title)."""
    back = yarn("back", *items[i - 1], k) if i else "<span></span>"
    return back + (yarn("next", *items[i + 1], k) if i + 1 < len(items) else "")


def plate(site, n):
    """The number of a level as a link, in the colour of its kind."""
    kind = site.levels[n]["kind"]
    return f'<a class="lp {slug(kind)}" href="level-{n}.html" title="Level {n}{", " + kind if kind else ""}">{n}</a>'
