#!/usr/bin/env python3
"""Builds the program that reads the captures, from the source of the solver project plus what only the wiki needs.

    build_reader.py [folder]    a folder of its own; the default is where the other tools look for the program

Set DROPCAT_READER to <folder>/target/release/dropcat to use one from another folder.
"""
import re
import shutil
import subprocess
import sys
from pathlib import Path

from common import READER, SOLVER, WIKI_READER

# In Rust: (the text it goes in front of or behind, the new text). Each must be there once.
BEFORE = [("    for l in &board.locks {\n        if l.key == ICE {\n            out +=", f'''    out += "{WIKI_READER}\\n";
    for (i, h) in board.holes.iter().enumerate() {{
        out += &format!("cells {{i}}: {{}}{{}}\\n", h.cells.iter().map(|c| format!("{{}},{{}} ", c.0, c.1)).collect::<String>(), if h.sand {{ "sand" }} else {{ "" }});
    }}
    for (cell, ms) in &board.fuses {{
        out += &format!("angry at row {{}} col {{}}: {{}}\\n", *cell as usize / board.width as usize, *cell as usize % board.width as usize, ms / 1000);
    }}
''')]
AFTER = [("fn bury(board: &mut Board, colours: &[Rgb]) -> Result<(), String> {\n", '''    // What lies under a scratcher, if it is known: lines "cat COLOUR R,C" and "hole COLOUR NEED v|h|free R,C R,C ...".
    if let Ok(text) = std::env::var("DROPCAT_UNDER") {
        for line in text.lines() {
            let words: Vec<&str> = line.split(' ').collect();
            let colour: usize = words[1].parse().unwrap();
            board.cats.resize(board.cats.len().max(colour + 1), 0);
            let at: Vec<(u8, u8)> = words.iter().filter_map(|w| w.split_once(',')).map(|(r, c)| (r.parse().unwrap(), c.parse().unwrap())).collect();
            if words[0] == "cat" {
                board.cats[colour] |= 1 << (at[0].0 as u32 * board.width as u32 + at[0].1 as u32);
                continue;
            }
            let covers = |h: &Hole| h.sand && h.cells.iter().any(|c| (h.row + c.0, h.col + c.1) == at[0]);
            let need = board.locks.iter().find(|l| l.key == HAND && covers(&board.holes[l.hole])).unwrap().need;
            let (row, col) = (at.iter().map(|p| p.0).min().unwrap(), at.iter().map(|p| p.1).min().unwrap());
            let axis = match words[3] { "v" => Axis::Vertical, "h" => Axis::Horizontal, _ => Axis::Free };
            let cells = at.iter().map(|p| (p.0 - row, p.1 - col)).collect();
            board.locks.push(Lock { hole: board.holes.len(), key: HAND, need });
            board.holes.push(Hole { colour: colour as u8, outer: Vec::new(), cells, need: words[2].parse().unwrap(), row, col, axis, sand: false, short: 0, gates: vec![] });
        }
        return Ok(());
    }
''')]

folder = Path(sys.argv[1]).expanduser().resolve() if len(sys.argv) > 1 else READER.parents[2]
folder.mkdir(parents=True, exist_ok=True)
shutil.copytree(SOLVER / "src", folder / "src", dirs_exist_ok=True)
source = folder / "src/reader.rs"
text = source.read_text()
for name in ["Cargo.toml", "Cargo.lock", *re.findall(r'include_str!\("\.\./(\S+)"\)', text)]:
    shutil.copy(SOLVER / name, folder)
for mark, _ in BEFORE + AFTER:
    if text.count(mark) != 1:
        sys.exit(f"The source of the reader has changed. Not found once: {mark.strip()}")
for mark, new in BEFORE:
    text = text.replace(mark, new + mark)
for mark, new in AFTER:
    text = text.replace(mark, mark + new)
source.write_text(text)
subprocess.run(["nice", "cargo", "build", "--release", "-j", "2"], cwd=folder, check=True)
