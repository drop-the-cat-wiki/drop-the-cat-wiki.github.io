"""The main page. Its words and its board are in content/main-page.yaml."""
from html import escape

import yaml

from ..parts import img, tint_of
from ..shell import add_page
from ..site import ROOT, TYPES
from .demo import demo_html

TEXT = yaml.safe_load((ROOT / "content/main-page.yaml").read_text())


def add(site):
    if "main page" not in site.boards:
        return
    intro = TEXT["intro"].format(solved=site.solved)
    first, *others = TYPES
    body = f"""<div class="hero"><div class="say"><h1>Drag the holes.<br>Drop the cats.</h1><p>{escape(intro)}</p>
<form class="stuck" id="stuck"><label for="lv2">Stuck on a level?</label><span><input id="lv2" inputmode="numeric" autocomplete="off" placeholder="Level number"><button class="go">Show me</button></span><small>Type its number to see the board and the solution.</small></form>
<p class="more"><a href="how-to-play.html">New here? Learn to play</a><a href="levels.html">Browse all levels</a></p></div>{demo_html(site, site.boards["main page"], TEXT["demo"])}</div>
{section(site, first)}{unlock_road(site)}
{"".join(section(site, kind) for kind in others)}"""
    add_page(site, "index", "Main page", body, about=intro)


def section(site, kind):
    """All entries of a kind, in a hole of the kind's colour."""
    about, entries = TYPES[kind], site.kinds[kind]
    tiles = "".join(
        f'<a class="tile" href="{e.slug}.html" title="{escape(e.summary)}">{img(e.icon, 76, "")}<span>{escape(e.title)}</span>'
        f'{f"<small>Level {e.level}</small>" if e.level else ""}</a>'
        for e in entries
    )
    return (
        f'<section class="hole" style="{tint_of(kind)}"><h2><a href="{kind}.html">{escape(about["title"])}</a>'
        f'<b class="badge" title="{len(entries)} entries">{len(entries)}</b></h2><p>{escape(about["intro"])}</p><div class="floor">{tiles}</div></section>'
    )


def unlock_road(site):
    """Everything that has a level, in the order in which the game unlocks it."""
    stops = "".join(
        f'<a class="stop" href="{e.slug}.html" title="{escape(e.summary)}" style="{tint_of(e.kind)}">{img(e.icon, 58, "")}<b>{e.level}</b><span>{escape(e.title)}</span></a>'
        for e in sorted((e for e in site.entries.values() if e.level), key=lambda e: e.level)
    )
    return (
        '<section class="road"><h2>What unlocks when</h2><p>Follow the yarn. Every stop is a level where the game adds something.</p>'
        f'<div class="scroll" tabindex="0" aria-label="Unlocks by level"><div class="track">{stops}</div></div></section>'
    )
