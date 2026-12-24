"""Adds the scripts, styles and search index, and writes everything to docs/."""
import hashlib
import re

from .bundle import bundle
from .parts import data
from .site import ROOT, TYPES

DOCS = ROOT / "docs"  # what GitHub Pages shows
OWN = ("index.js", "site.js", "style.css")


def add_assets(site):
    entries = [[e.title, e.slug, e.icon, TYPES[e.kind]["one"], e.summary, " ".join(e.head.get("also", []))] for e in site.entries.values()]
    kinds = [[about["title"], kind, "", "Section", about["intro"], ""] for kind, about in TYPES.items()]
    site.files["index.js"] = f"const INDEX={data(entries + kinds)},LEVELS={data(list(site.levels))};".encode()
    site.files["site.js"] = bundle(ROOT / "theme/site/index.js").encode()
    # Joined in the order of their names, which is why these start with a number.
    site.files["style.css"] = "\n".join(p.read_text() for p in sorted((ROOT / "theme/styles").glob("*.css"))).encode()
    site.files[".nojekyll"] = b""  # tells GitHub Pages to serve the files as they are


def write(site):
    stamp_addresses(site)
    for name, content in site.files.items():
        path = DOCS / name
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists() or path.read_bytes() != content:
            path.write_bytes(content)
    for path in [*DOCS.glob("*.*"), *(DOCS / "img").rglob("*.*")]:
        if str(path.relative_to(DOCS)) not in site.files:
            path.unlink()


def stamp_addresses(site):
    """Puts ?v=<hash of the file> behind the address of every file, so that browsers fetch a changed file at once
    instead of showing the one they kept."""
    files = site.files

    def stamp(*names):
        return "?v=" + hashlib.md5(b"".join(files[n] for n in names)).hexdigest()[:8]

    def pictures(text):
        text = re.sub(r"img/[\w./-]+\.(?:svg|webp)", lambda m: m[0] + stamp(m[0]) if m[0] in files else m[0], text)
        # Addresses that scripts put together, like img/cats/${name}.webp, get one stamp for all files they can mean.
        family = lambda m: sorted(n for n in files if n.startswith(m[1]) and n.endswith(m[2]))
        return re.sub(r"(img/[\w/-]+)\$\{[^}]+\}\.(\w+)", lambda m: m[0] + stamp(*family(m)), text)

    # Pictures first: the stamps of scripts and styles depend on those inside them.
    for name in OWN:
        files[name] = pictures(files[name].decode()).encode()
    own = re.compile(r'(?<=")(?:' + "|".join(map(re.escape, OWN)) + r')(?=")')
    for name, page in site.pages.items():
        files[name] = own.sub(lambda m: m[0] + stamp(m[0]), pictures(page)).encode()
