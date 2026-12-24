"""Pictures: icons, cats and screenshots."""
from PIL import Image

from .site import ROOT

IMAGES = ROOT / "images"
# Screenshots of the solver project, which is not in this repository. A page can use one by name; the first build
# after that puts a smaller copy into images/.
SCREENSHOTS = ROOT.parent / "wiki/images"
LARGEST = 900  # pixels


def add_cats(site):
    for path in (IMAGES / "cats").glob("*.webp"):
        site.files[f"img/cats/{path.name}"] = path.read_bytes()


def add_icons(site):
    """An entry's icon is its `art`, or a file in images/icons/ named by `icon` or else after the entry."""
    for e in site.entries.values():
        if e.art:
            e.icon = f"img/art-{e.slug}.svg"
            continue
        name = e.head.get("icon", e.slug)
        path = next((p for p in (IMAGES / f"icons/{name}.svg", IMAGES / f"icons/{name}.webp") if p.exists()), None)
        if not path:
            site.error(e.file, f"no icon {name} in images/icons, and no art")
            continue
        e.icon = f"img/icon-{path.name}"
        site.files[e.icon] = path.read_bytes()


def picture(site, name, where):
    """The address and size of a picture from images/."""
    path = next(IMAGES.glob(f"{name}.*"), None)
    if not path:
        source = SCREENSHOTS / f"{name}.png"
        if not source.exists():
            site.error(where, f"no picture {name}")
            return "", 0, 0
        im = Image.open(source).convert("RGB")
        im.thumbnail((LARGEST, LARGEST))
        path = IMAGES / f"{name}.webp"
        im.save(path, quality=84)
    site.files[f"img/{path.name}"] = path.read_bytes()
    with Image.open(path) as im:
        return f"img/{path.name}", *im.size
