"""One page for each entry in content/."""
from html import escape

from ..markup import article, links
from ..media import picture
from ..parts import crumbs, current, img, neighbours, plate, tint_of
from ..shell import add_page
from ..site import TYPES
from .demo import demo_html


def add(site):
    for e in site.entries.values():
        text, headings = article(site, e.body, e.file)
        lead, heading, rest = text.partition("<h2")
        levels = [n for n, level in site.levels.items() if e.slug in level["pieces"]]
        demo = demo_html(site, site.boards[e.slug], e.demo) if e.slug in site.boards else ""
        group = site.kinds[e.kind]
        ends = neighbours([(f"{o.slug}.html", o.title) for o in group], group.index(e), TYPES[e.kind]["colour"])
        body = (
            f'<article class="{e.kind}" style="{tint_of(e.kind)}">{crumbs((f"{e.kind}.html", TYPES[e.kind]["title"]))}<h1>{escape(e.title)}</h1>'
            f'{fact_box(site, e, levels)}<div class="lead">{lead}</div>{contents(headings, levels)}{demo}{heading}{rest}{levels_with(site, e, levels)}'
            f'<div class="ends">{ends}</div>{siblings(e, group)}</article>'
        )
        add_page(site, e.slug, e.title, body, about=e.summary)


def fact_box(site, e, levels):
    """The box on the right: icon, the game's own words, facts and a picture."""
    facts = dict(e.head.get("facts") or {})
    if e.level and "Opens" not in facts:
        facts = {"First seen": f"[[level {e.level}]]" if e.level in site.levels else f"Level {e.level}", **facts}
    if levels:
        facts["Levels with it"] = f"{len(levels)} of {len(site.levels)}"
    words = lambda v: {True: "Yes", False: "No"}[v] if isinstance(v, bool) else str(v)
    rows = "".join(f"<dt>{escape(str(k))}</dt><dd>{links(site, escape(words(v)), e.file)}</dd>" for k, v in facts.items() if v is not None)
    says = f'<blockquote>{escape(e.head["says"])}<cite>The game</cite></blockquote>' if e.head.get("says") else ""
    shot = ""
    if e.head.get("picture"):
        src, w, h = picture(site, e.head["picture"], e.file)
        text = escape(e.head.get("picture_text", ""))
        shot = f'<div class=pic><a href="{src}"><img src="{src}" width="{w}" height="{h}" alt="{text or escape(e.title)}"></a>{f"<small>{text}</small>" if text else ""}</div>'
    return f'<aside class="info"><h2>{escape(e.title)}</h2><div class="art">{img(e.icon, 128, "")}</div>{says}{f"<dl>{rows}</dl>" if rows else ""}{shot}</aside>'


def contents(headings, levels):
    """The list of headings, for pages long enough to need one."""
    if levels:
        headings = [*headings, ("levels-with-it", "Levels with it")]
    if len(headings) <= 3:
        return ""
    return '<div class="toc"><b>On this page</b>' + "".join(f'<a href="#{i}">{title}</a>' for i, title in headings) + "</div>"


def levels_with(site, e, levels):
    if not levels:
        return ""
    return (
        f'<h2 id="levels-with-it">Levels with it</h2><p>{escape(e.title)} is on {len(levels)} of the {len(site.levels)} levels in this wiki. '
        f'Purple is Hard, red is Super Hard.</p><div class="plates">{"".join(plate(site, n) for n in levels)}</div>'
    )


def siblings(e, group):
    """The box at the foot of the page with all entries of the same kind."""
    names = "".join(f'<a href="{o.slug}.html"{current(o is e)}>{img(o.icon, 26)}{escape(o.title)}</a>' for o in group)
    return f'<section class="navbox"><h2><a href="{e.kind}.html">{escape(TYPES[e.kind]["title"])}</a><b class="badge">{len(group)}</b></h2><div>{names}</div></section>'
