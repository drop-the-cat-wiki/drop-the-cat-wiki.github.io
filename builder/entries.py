"""The entries: one Markdown file each in content/<kind>/, with the facts about it at the top."""
import re

import yaml

from .site import ROOT, TYPES, slug


class Entry:
    def __init__(self, kind, path, head, body):
        self.kind, self.slug, self.head, self.body = kind, path.stem, head, body
        self.file = f"{kind}/{path.name}"
        self.title = str(head.get("title", path.stem))
        self.summary = head.get("summary") or ""
        self.level = head.get("level")
        self.art, self.demo = head.get("art"), head.get("demo")
        self.icon = ""  # set by media.add_icons()


def load(site):
    for kind in TYPES:
        for path in sorted((ROOT / "content" / kind).glob("*.md")):
            if entry := read(site, kind, path):
                if entry.slug in site.entries:
                    site.error(entry.file, f"there is another {entry.slug}")
                site.entries[entry.slug] = entry
                site.kinds[kind].append(entry)
        site.kinds[kind].sort(key=lambda e: (e.head.get("order", 50), e.level or 999, e.title))


def read(site, kind, path):
    parts = re.match(r"---\n(.*?)\n---\n(.*)", path.read_text(), re.S)
    if not parts:
        return site.error(path.name, "no front matter")
    try:
        head = yaml.safe_load(parts[1])
    except yaml.YAMLError as x:
        return site.error(path.name, x)
    entry = Entry(kind, path, head, parts[2])
    for need in ("title", "summary"):
        if not head.get(need):
            site.error(entry.file, f"no {need}")
    if not isinstance(entry.level, (int, type(None))):
        site.error(entry.file, f"level must be a plain number, not {entry.level!r}")
        entry.level = None
    return entry


TEMPLATE = """---
title: {title}
icon: {slug}
level:
summary: One sentence that says what it is.
says:
facts:
{facts}---
**{title}** is …

## How it works

-

## Tips

:::tip
…
:::
"""


def new(kind, title):
    """Starts the file of a new entry."""
    if kind not in TYPES:
        raise SystemExit(f"no such kind: {kind}. There are: {', '.join(TYPES)}")
    path = ROOT / "content" / kind / f"{slug(title)}.md"
    if path.exists():
        raise SystemExit(f"{path} is there already")
    path.parent.mkdir(exist_ok=True)
    facts = "".join(f"  {name}:\n" for name in TYPES[kind]["facts"])
    path.write_text(TEMPLATE.format(title=title, slug=slug(title), facts=facts))
    print(f"wrote {path}")
