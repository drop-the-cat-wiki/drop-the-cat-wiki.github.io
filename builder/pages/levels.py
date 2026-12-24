"""The list of all levels. theme/site/level-list.js runs its filters."""
from html import escape

from ..parts import crumbs, img, plate, tint
from ..shell import add_page
from ..site import slug

# Name in the data, as shown, colour of the board, button on the home screen.
KINDS = [("", "Normal", "Blue", "Green"), ("Hard", "Hard", "Purple", "Purple"), ("Super Hard", "Super Hard", "Pink", "Red, with a skull")]


def add(site):
    used = {p for level in site.levels.values() for p in level["pieces"]}
    kinds = "".join(f'<button data-kind="{name}" aria-pressed="false" class="lp{" " + slug(kind) if kind else ""}">{name}</button>' for kind, name, *_ in KINDS)
    chips = "".join(f'<button data-piece="{e.slug}" aria-pressed="false">{img(e.icon, 28)}{escape(e.title)}</button>' for e in site.kinds["pieces"] if e.slug in used)
    grid = "".join(
        f'<a class="lp {slug(level["kind"])}" href="level-{n}.html" data-pieces="{" ".join(level["pieces"])}" data-kind="{level["kind"] or "Normal"}">{n}<small>{level["time"]}</small></a>'
        for n, level in site.levels.items()
    )
    body = f"""<article style="{tint("o")}">{crumbs()}<h1>All levels</h1><p class="lead">Every level has its board, its time limit and, for {site.solved} of {len(site.levels)}, a solution you can step through.</p>
<div class="filter"><div class="kinds">{kinds}</div><div class="chips">{chips}</div><p id="count" aria-live="polite">Pick a kind or a piece to narrow the list. The small number is the time limit.</p></div><div class="plates big" id="grid">{grid}</div>
<h2 id="kinds">Three kinds of level</h2><p>The colour of the board tells you the kind. The rules are the same, and so is the pay: 40 coins a win.</p>{kinds_table(site)}</article>"""
    add_page(site, "levels", "All levels", body, about="Every level of Drop the Cat with its board and a step-by-step solution.")


def kinds_table(site):
    of_kind = {kind: [n for n, level in site.levels.items() if level["kind"] == kind] for kind, *_ in KINDS}
    # Level 1 has no page yet, so the first normal level is written out.
    first = {kind: plate(site, min(ns)) if kind else "Level 1" for kind, ns in of_kind.items()}
    rows = {
        "Board and sky": [board for _, _, board, _ in KINDS],
        "Button on the home screen": [button for *_, button in KINDS],
        "First one": [first[kind] for kind, *_ in KINDS],
        "How many": [len(of_kind[kind]) for kind, *_ in KINDS],
    }
    head = "<tr><th></th>" + "".join(f"<th>{name}</th>" for _, name, *_ in KINDS) + "</tr>"
    lines = "".join(f"<tr><th>{title}</th>" + "".join(f"<td>{cell}</td>" for cell in cells) + "</tr>" for title, cells in rows.items())
    return f'<div class="scroll"><table>{head}{lines}</table></div>'
