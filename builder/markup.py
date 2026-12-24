"""Turns the text of an entry into HTML: Markdown, plus [[links]], ![pictures](name), :::notes and {{lists}}."""
import re
from html import escape

import markdown

from . import lists
from .media import picture
from .parts import img
from .site import slug

# Coloured notes, written as :::tip ... ::: and styled in theme/styles/75-notes.css.
NOTES = {
    "tip": "Tip",
    "warning": "Watch out",
    "unknown": "Still frozen: nobody knows yet",
    "cost": "This costs something",
}


def plain(heading):
    return re.sub(r"[*`]", "", heading)


def article(site, text, where):
    """Returns the HTML and the main headings as [(id, title), ...]."""
    headings = []

    def heading(m):
        level, title = len(m[1]), m[2].strip()
        if level == 2:
            headings.append((slug(plain(title)), plain(title)))
        return f'<h{level} id="{slug(plain(title))}">{title}</h{level}>'

    def note(m):
        if m[1] not in NOTES:
            site.error(where, f"no note called '{m[1]}'")
            return m[2]
        return f'\n<aside class="call {m[1]}" markdown="1">\n<b class="tag">{NOTES[m[1]]}</b>\n\n{m[2].strip()}\n\n</aside>\n'

    def figure(m):
        src, w, h = picture(site, m[2], where)
        shape = "wide" if w > h * 1.3 else "tall" if h > w * 1.1 else ""
        words = escape(m[1])
        return f'<figure class="{shape}"><img src="{src}" width="{w}" height="{h}" alt="{words}" loading="lazy"><figcaption>{words}</figcaption></figure>'

    def made_list(m):
        if m[1] not in lists.LISTS:
            site.error(where, f"no list called '{m[1]}'")
            return ""
        return lists.LISTS[m[1]](site, m[2], where)

    text = re.sub(r"^(##+) (.+)$", heading, text, flags=re.M)
    text = re.sub(r"^:::(\w+)\n(.*?)^:::$", note, text, flags=re.M | re.S)
    text = re.sub(r"^\{\{(\w+)(?: ([\w-]+))?\}\}$", made_list, text, flags=re.M)
    text = re.sub(r"^!\[([^\]]*)\]\(([\w-]+)\)$", figure, text, flags=re.M)
    # In a table, Markdown would take the | of [[link|text]] for the end of a cell. It is hidden for that moment.
    hide = lambda m: m[0].replace("|", "\x01")
    out = markdown.markdown(re.sub(r"\[\[[^\]]+\]\]", hide, text), extensions=["tables", "md_in_html", "sane_lists"])
    out = links(site, out.replace("\x01", "|"), where)
    return out.replace("<table>", '<div class="scroll"><table>').replace("</table>", "</table></div>"), headings


def links(site, text, where, icons=True):
    """Replaces every [[target]], [[target|text]] and [[target#section]]. The first link to an entry gets its icon."""
    seen = set()

    def one(m):
        target, words = m[1], m[2]
        name = target.partition("#")[0]
        entry = site.entries.get(slug(name))
        # Everyday words are written small inside a sentence: "drag a hole", not "drag a Hole".
        before = m.string[max(0, m.start() - 3) : m.start()]
        if entry and not words and entry.head.get("common") and re.search(r"[a-z0-9,)] $", before):
            words = entry.title.lower()
        first = name not in seen
        seen.add(name)
        return link(site, target, words, where, icons and first)

    return re.sub(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]", one, text)


def link(site, target, words, where, icon=True):
    name, _, section = target.partition("#")
    if m := re.fullmatch(r"level (\d+)", name.lower()):
        if int(m[1]) not in site.levels:
            return escape(words or name)
        return f'<a class="lv" href="level-{m[1]}.html">{escape(words or "level " + m[1])}</a>'
    if name == "levels":
        return f'<a href="levels.html">{escape(words or "level list")}</a>'
    entry = site.entries.get(slug(name))
    if not entry:
        site.error(where, f"link to '{name}', which is no entry")
        return escape(words or name)
    if section and slug(section) not in {slug(plain(h)) for h in re.findall(r"^##+ (.+)", entry.body, re.M)}:
        site.error(where, f"{entry.slug} has no section '{section}'")
    address = f"{entry.slug}.html" + (f"#{slug(section)}" if section else "")
    return f'<a href="{address}" title="{escape(entry.summary)}">{img(entry.icon, 22) if icon else ""}{escape(words or entry.title)}</a>'
