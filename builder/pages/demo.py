"""A board to play with, on the page of an entry or the main page. theme/site/demo.js brings it to life."""
from html import escape

from ..markup import links
from ..parts import data, img


def demo_html(site, board, demo):
    booster = demo.get("tool")
    use = f'<button class="go use">{img(site.entries[booster].icon, 34)}Use {escape(site.entries[booster].title)}</button>' if booster else ""
    text = links(site, escape(demo.get("text", "")), "demo", icons=False)
    return (
        f'<section class="demo" data-board="{escape(data(board))}"{f" data-booster={booster}" if booster else ""}><div class="stage"></div>'
        f'<div class="side"><h2 class="try">Try it</h2><p class="hint" aria-live="polite">{text}</p>'
        f'<div class="buttons">{use}<button class="again">Start again</button></div></div></section>'
    )
