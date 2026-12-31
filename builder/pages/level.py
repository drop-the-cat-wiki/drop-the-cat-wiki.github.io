"""One page for each level in data/levels.json. theme/site/level.js draws the board and steps through the solution."""
from ..markup import link
from ..parts import crumbs, data, neighbours, tint
from ..shell import add_page
from ..site import slug

GUESSED = '<aside class="call unknown"><b class="tag">The boxes are a guess</b><p>Some cats on this level wait where nobody can see them, and their order here is worked out, not seen. If a different cat comes up in your game, press Pause and find the nearest matching step.</p></aside>'
UNSOLVED = '<aside class="call unknown"><b class="tag">Still frozen: no solution yet</b><p>{}</p></aside>'


def add(site):
    numbers = [(f"level-{n}.html", f"Level {n}") for n in site.levels]
    for i, (n, level) in enumerate(site.levels.items()):
        kind = level["kind"]
        badge = f' <em class="lp {slug(kind)}">{kind}</em>' if kind else ""
        body = f"""<article class="level {slug(kind)}" style="{tint("o")}">{crumbs(("levels.html", "All levels"))}<h1>Level {n}{badge}</h1>
<div class="solve" id="solve"><div class="stage"></div><div class="side"><div class="steps"><p class="now" id="now" aria-live="polite"></p><div class="buttons"><button id="back">Back</button><button id="run" class="go">Play</button><button id="next">Next</button></div><input id="at" type="range" min="0" value="0" aria-label="Step"></div><button id="mine">Try it yourself</button><dl>{facts(site, n, level)}</dl></div></div>{notes(level)}<ol class="list" id="list"></ol><div class="ends">{neighbours(numbers, i, "o")}</div></article>"""
        content = data({"board": level["board"], "kind": kind, "solution": level.get("solution")})
        add_page(
            site, f"level-{n}", f"Level {n}", body, menu="levels",
            about=f"Level {n} of Drop the Cat: the board, the time limit and a step-by-step solution.",
            data=f'<script type="application/json" id="level-data">{content}</script>',
        )


def facts(site, n, level):
    board = level["board"]
    hidden = [h["under"] for h in board["holes"] if "under" in h]
    rows = {
        "Kind": level["kind"] or "Normal",
        "Time limit": level["time"] or "Not noted yet",
        "Board": f'{board["w"]} × {board["h"]}',
        "Holes": sum(not h.get("sand") and not h.get("hands") for h in board["holes"]) + sum(len(u["holes"]) for u in hidden),
        "Cats": sum(q["k"] not in "mM" for q in board["cats"]) + sum(len(b["queue"]) for b in board["boxes"]) + sum(len(u["cats"]) for u in hidden),
    }
    if "solution" in level:
        rows["Solution"] = f'{len(level["solution"])} drags'
    out = "".join(f"<dt>{name}</dt><dd>{value}</dd>" for name, value in rows.items())
    if level["pieces"]:
        out += f'<dt>Pieces</dt><dd class="has">{"".join(link(site, p, None, f"level {n}") for p in level["pieces"])}</dd>'
    return out


def notes(level):
    out = GUESSED if level.get("guess") else ""
    if "solution" not in level:
        unknown = any(not cat["k"] for b in level["board"]["boxes"] for cat in b["queue"])
        out += UNSOLVED.format("Some cats in the boxes are not known yet, so this board cannot be finished." if unknown else "The board is here to practise on.")
    return out
