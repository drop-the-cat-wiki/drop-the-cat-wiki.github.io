"""One page for each kind of entry, listing its entries."""
from html import escape

from ..parts import crumbs, img, tint_of
from ..shell import add_page
from ..site import TYPES


def add(site):
    for kind, about in TYPES.items():
        rows = "".join(
            f'<a class="line" href="{e.slug}.html">{img(e.icon, 64, "")}<span><b>{escape(e.title)}</b>{escape(e.summary)}</span>'
            f'{f"<small>Level {e.level}</small>" if e.level else ""}</a>'
            for e in site.kinds[kind]
        )
        title, intro = escape(about["title"]), escape(about["intro"])
        body = f'<article style="{tint_of(kind)}">{crumbs()}<h1>{title}</h1><p class="lead">{intro}</p><div class="lines">{rows}</div></article>'
        add_page(site, kind, about["title"], body, about=about["intro"])
