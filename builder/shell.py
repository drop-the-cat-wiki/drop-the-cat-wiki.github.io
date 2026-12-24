"""The frame around every page: theme/page.html with header, menu and footer."""
from html import escape
from string import Template

from .parts import current, img, tint_of
from .site import ROOT, TYPES

PAGE = Template((ROOT / "theme/page.html").read_text().rstrip("\n"))


def add_page(site, name, title, body, about, menu=None, data=""):
    """Adds <name>.html. `menu` is the entry marked in the menu if it is not the page itself."""
    cats = "".join(f'<img src="img/cat-{k}.svg" alt="" width="54" height="54" loading="lazy">' for k in "wobugkrypn")
    site.pages[f"{name}.html"] = PAGE.substitute(
        title=escape("Drop the Cat Wiki" if name == "index" else f"{title} | Drop the Cat Wiki"),
        about=escape(about),
        menu=menu_html(site, menu or name),
        body=body,
        cats=cats,
        top=max(site.levels),
        data=data,
    )


def menu_html(site, here):
    out = "".join(f'<a class="top" href="{name}.html"{current(here == name)}>{title}</a>' for name, title in (("index", "Main page"), ("levels", "All levels")))
    for kind, about in TYPES.items():
        entries = site.kinds[kind]
        is_open = " open" if here == kind or any(e.slug == here for e in entries) else ""
        links = "".join(f'<a href="{e.slug}.html"{current(e.slug == here)}>{img(e.icon, 24)}{escape(e.title)}</a>' for e in entries)
        out += f'<details style="{tint_of(kind)}"{is_open}><summary>{escape(about["title"])}<b class="badge">{len(entries)}</b></summary>{links}</details>'
    return out
