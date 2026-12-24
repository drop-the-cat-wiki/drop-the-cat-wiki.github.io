#!/usr/bin/env python3
"""Builds the wiki into docs/.

    build.py                      build everything; if anything is wrong, list it and leave docs/ as it was
    build.py new pieces "Mouse"   start the file of a new entry
"""
import sys

from builder import boards, entries, media, output, pages
from builder.pages.home import TEXT
from builder.site import Site


def build():
    site = Site()
    entries.load(site)
    boards.run(site, home=TEXT)
    media.add_cats(site)
    media.add_icons(site)
    for page in pages.ALL:
        page.add(site)
    if site.errors:
        raise SystemExit("NOT BUILT\n" + "\n".join(dict.fromkeys(site.errors)))
    output.add_assets(site)
    output.write(site)
    size = sum(map(len, site.files.values())) / 1e6
    print(f"built {len(site.pages)} pages: {len(site.entries)} entries, {len(site.levels)} levels, {size:.1f} MB")


if sys.argv[1:2] == ["new"] and len(sys.argv) == 4:
    entries.new(*sys.argv[2:])
elif len(sys.argv) == 1:
    build()
else:
    raise SystemExit(__doc__)
