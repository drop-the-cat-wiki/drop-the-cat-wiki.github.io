"""Lists that fill themselves, written in an entry as {{name}} or {{name group}} on a line of its own.

To add one, write a function (site, group, where) -> HTML and put it into LISTS.
"""
from html import escape

from .media import IMAGES
from .parts import img


def cats(site, group, where):
    """All colours of cats."""
    figures = "".join(
        f'<figure><img src="img/cat-{k}.svg" alt="" width="110" height="110"><figcaption>{name.capitalize()}</figcaption></figure>'
        for k, name in site.colours.items()
    )
    return f'<div class="gallery">{figures}</div>'


def sprites(site, group, where):
    """Pictures of one group: a kind of entry (its icons), `star`, `sitting`, or the first word of files in images/cats/."""
    if group in site.kinds:
        found = [(e.icon, e.title) for e in site.kinds[group]]
    elif group == "star":
        found = [("img/cats/star.webp", "Star")]
    else:
        names = {k: k if group == "sitting" else f"{group}-{k}" for k in site.colours}
        found = [(f"img/cats/{names[k]}.webp", colour.capitalize()) for k, colour in site.colours.items() if (IMAGES / f"cats/{names[k]}.webp").exists()]
    if not found:
        site.error(where, f"no sprites called '{group}'")
    return '<div class="sprites">' + "".join(f'<a href="{src}">{img(src, 84, "")}<span>{escape(name)}</span></a>' for src, name in found) + "</div>"


def sounds(site, group, where):
    """Every sound of theme/sound.js with a button to play it."""
    rows = "".join(
        f'<li><button data-sound="{key}" aria-label="Play: {escape(title)}">Play</button><span><b>{escape(title)}</b><br>{escape(text)}</span></li>'
        for key, (title, text) in site.sounds.items()
    )
    return f'<ul class="sounds">{rows}</ul>'


LISTS = {"cats": cats, "sprites": sprites, "sounds": sounds}
