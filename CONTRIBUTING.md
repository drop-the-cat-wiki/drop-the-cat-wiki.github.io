# Working on the wiki

How the site is built, and where each new thing goes. The game itself is in the [README](README.md).

## Getting started

Needs Python with `markdown`, `pyyaml` and `pillow`, and Node.

    python3 serve.py          # live preview on http://localhost:8765, reloads itself on every save
    python3 build.py          # build once. Stops with a list if a link, picture or board is wrong

| Folder | What is in it |
|---|---|
| `content/` | The text: one Markdown file for each entry |
| `data/levels.json` | All levels with their solutions |
| `images/` | Icons, screenshots, and the cats cut out of the game |
| `theme/board/` | The boards: rules, drawing and animation. `pieces/` has one file for each piece |
| `theme/site/` | The rest of the scripts: search, sound button, demos, level pages |
| `theme/styles/` | The styles, joined in the order of the file names |
| `builder/` | What `build.py` does. `pages/` has one file for each sort of page |
| `tools/` | Import of levels and pictures. Only needed for new ones |
| `docs/` | The finished site, which is what GitHub Pages shows. Never edit it by hand |

Only things a player wants to know go in here. Working notes and open questions stay out of it.
Scripts and styles are formatted with `npx prettier --write theme builder tools`.

## Adding things

| New | What to do |
|---|---|
| Entry | `python3 build.py new pieces "Mouse"`, then fill in the file. See below |
| Kind of entry | A block in `types.yaml` and a folder of that name in `content/` |
| Piece on the boards | A file in `theme/board/pieces/`, and a line in its `index.js`, which explains what a piece can do |
| The same piece in imported levels | A function and a pattern in `LINES` of `tools/import_levels.py` |
| Booster to play with | `theme/board/boosters.js`, then `tool: name` in the demo of its entry |
| Sound | `theme/sound.js` |
| Animation | `theme/board/effects.js` for the times, `theme/styles/60-motion.css` for the movement |
| Coloured note, `:::name` | `NOTES` in `builder/markup.py`, and `theme/styles/75-notes.css` |
| List that fills itself, `{{name}}` | `builder/lists.py` |
| Sort of page | A file in `builder/pages/`, and its name in `ALL` there |
| Icon from a screenshot | A line in `tools/make_icons.py` |

## Writing an entry

    python3 build.py new pieces "Mouse"

makes `content/pieces/mouse.md`. The menu, main page, search, unlock road and the links at the foot of the pages follow by themselves.
The kinds are `pieces`, `boosters`, `events`, `items` and `guides`.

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
`{{cats}}`, `{{sounds}}` and `{{sprites bow}}` on their own line are lists that fill themselves.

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

`set` adds the rest: `hole R,C` with `axis v`, `axis h`, `need 2`, `layer r`, `lock g 2`, `ice 3`, `dynamite 2`, `hands 2`, `rope y 1` (colour and strands), `gate up` (or `down`, `left`, `right`) or `star`; `cat R,C` with `star`, `key g`, `key hand`, `scissors y` or `angry 30`;
`box R,C left r g g+y b*` (`+y` holds a yellow key, `*` is a star); `tower R,C r g`; `tie R,C R,C`; `path y R,C R,C ...` (a Color Path and its cells).
Which words there are is up to the files in `theme/board/pieces/`.
With `tool: balloon` (or `churu`, `rocket`) the player gets that booster.
The build checks that the board can be won, and with a booster also that it cannot be won without.

## New levels

    python3 tools/build_reader.py     # once, and again when new pieces can be read
    python3 tools/import_levels.py

reads saved screenshots and plays, which are kept outside this repository, and adds them to `data/levels.json`. Levels that already have a solution stay as they are;
add their numbers, or `--all`, to read them again. A level that then has no solution keeps the old one.
What a scratcher hides comes from the first picture taken after it broke. Those pictures are not kept for ever.
Where no complete play is known, the solution is a plan nobody has played; `guess` marks one that had to guess hidden cats.
Where drags went otherwise than planned, `tools/solve.mjs` looks for what each of them did, from the boards seen before and after.
`python3 tools/repair_plays.py FOLDER LEVEL ...` writes such plays out as one list of drags.

## Motion and sound

The boards move the way the game does. The times are measured in a screen recording at 30 frames a second and stand at the top of `theme/board/effects.js`.
`tools/make_poses.py` cuts the bowing and tumbling cats out of such a recording.
The sounds are made from tones and noise, after pitches measured in the game. Do not put recordings of the game's audio here: they belong to ACTIONFIT.

## Keeping the boards true to the game

These two tools also need `numpy`, and `scipy` (to cut out) or Chrome (to compare), and the saved screenshots.
The cats and keys are the game's own pictures; everything else is drawn in `theme/board/` with sizes and colours measured in the captures.

    python3 tools/compare.py 16 150 -o sheet.png    # the game next to the wiki, and how far apart they are
    python3 tools/make_sprites.py keys              # cuts pictures out again: sitting, lying, behind or keys

Compare a few levels after every change to the drawing, and one with every new piece. Most levels score between 5 and 12;
the cats blink and lean in the game, and what lies outside the board counts too, so 0 is not possible.
Some cats seen from behind come from screenshots that are not kept for ever: the pictures in `images/cats` are the ones to keep.
