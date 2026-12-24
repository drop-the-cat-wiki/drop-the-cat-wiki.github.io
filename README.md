# Drop the Cat Wiki

A fan-made guide to the puzzle game Drop the Cat: every piece, booster and event, and level solutions to step through.

**Read it at https://drop-the-cat-wiki.github.io/**

Not made by or connected with ACTIONFIT, who own the game and its art, including the pictures here.

## Working on it

Text in `content/`, looks in `theme/`, finished pages in `docs/`, which is what GitHub Pages shows. Needs Python with `markdown`, `pyyaml` and `pillow`, and Node.

    python3 serve.py          # live preview on http://localhost:8765, refreshes itself on every save
    python3 build.py          # build once. Stops with a list if a link, picture or board is wrong

Only things a player wants to know go in here. Working notes and open questions stay out of it.

## A new entry

    python3 build.py new pieces "Mouse"

makes `content/pieces/mouse.md`. Fill it in and save. The menu, main page, search, unlock line and the links at the foot of the pages follow by themselves.
The kinds are `pieces`, `boosters`, `events`, `items` and `guides`. For a new kind, add a block to `types.yaml` and make a folder of that name.

| Line at the top | Meaning |
|---|---|
| `title`, `summary` | Needed. The summary shows in lists and in the search |
| `level` | Where it unlocks. Puts it on the unlock line |
| `icon` | Name of a file in `images/icons/` (webp or svg). Or draw one with `art`, a small board |
| `says` | The game's own words |
| `also` | Other words people search for: `[paw, hand]` |
| `picture`, `picture_text` | A picture from `images/` for the box on the right |
| `facts` | Rows of that box: `{Kind: Obstacle}` |
| `common: true` | An everyday word, small inside a sentence: "a hole", not "a Hole" |
| `order` | Place in the list, if level and title are not enough |
| `demo` | A board to play on, see below |

In the text: `[[box]]` or `[[box|boxes]]` links to an entry, `[[level 150]]` to a level, `![Words](picture)` on its own line shows a picture.
`:::tip`, `:::warning`, `:::cost` and `:::unknown` open a coloured note, `:::` closes it.

## A board to play on

    demo:
      text: Take both cats that hold a paw.
      map: |
        PP.p
        #%.p
        u%.U
      set: ["hole 1,1 hands 2", "cat 0,3 key hand", "cat 1,3 key hand"]

Small letters are cats, capitals are holes, `.` floor, `#` wall, `~` sand, `%` scratcher, `=` rope. Cells are row,column from 0.
Colours: w white, k black, n dark blue, b light blue, r red, p pink, u purple, g green, y yellow, o orange.

`set` adds the rest: `hole R,C` with `axis v`, `axis h`, `need 2`, `layer r`, `lock g 2`, `ice 3`, `hands 2`, `rope y 1` (colour and strands), `gate up` (or `down`, `left`, `right`) or `star`; `cat R,C` with `star`, `key g`, `key hand`, `scissors y` or `angry 30`;
`box R,C left r g g+y b*` (`+y` holds a yellow key, `*` is a star); `tower R,C r g`; `tie R,C R,C`.
The build checks that the board can be won.

## New levels

    python3 tools/import_levels.py

reads the boards and plays saved by a separate solver project, which is not in this repository, and adds them to `data/levels.json`. Levels that already have a solution stay as they are.

## Motion and sound

`theme/board.js` shows what changed on a board the way the game does, after 30 frames a second of a screen recording: the tinted trail (0.28 s), the bow (0.13 s), the tumble (0.26 s and more in a deep hole), the hole that shows its 0 for 0.3 s and closes in 0.2 s, and the win.
`tools/make_poses.py` cuts the bowing and tumbling cats out of such frames. `theme/sound.js` makes the sounds from tones and noise, after the pitches measured in the game. Do not put recordings of the game's audio here: they belong to ACTIONFIT.
The page "Sprites and sounds" lists all of them by itself.

## Keeping the boards true to the game

These two tools also need `numpy`, and `scipy` (to cut out) or Chrome (to compare), and the captures of the solver project.
The cats and keys are the game's own pictures; everything else is drawn in `theme/board.js` with sizes and colours measured in the captures.

    python3 tools/compare.py 16 150 -o sheet.png    # the game next to the wiki, and how far apart they are
    python3 tools/make_sprites.py keys              # cuts pictures out again: sitting, lying, behind or keys

Compare a few levels after every change to the drawing, and one with every new piece. Most levels score between 5 and 12;
the cats blink and lean in the game, and what lies outside the board counts too, so 0 is not possible.
Some cats seen from behind come from `debug/` of the solver, which is not kept for ever: the pictures in `images/cats` are the ones to keep.
