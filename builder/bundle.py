"""Joins the scripts of theme/ into one file.

Browsers refuse to load modules from a folder on disk, and the pages should work there too. So every module becomes a
function that returns its exports, in an order in which each one comes after those it imports.
"""
import re
from pathlib import Path

IMPORT = re.compile(r"^import (?:(\w+)|\{([^}]*)\}) from '([^']+)';\n", re.M)
REEXPORT = re.compile(r"^export \{([^}]*)\} from '([^']+)';\n", re.M)
EXPORT = re.compile(r"^export (?=(?:async )?(?:const|let|function|class) ([\w$]+))", re.M)


def bundle(entry: Path):
    order, names = [], {}

    def add(path, above=()):
        if path in above:
            raise SystemExit(f"modules import each other in a circle: {' -> '.join(p.name for p in (*above, path))}")
        if path in names:
            return names[path]
        code = path.read_text()
        for *_, source in IMPORT.findall(code) + REEXPORT.findall(code):
            add((path.parent / source).resolve(), (*above, path))
        module = lambda source: names[(path.parent / source).resolve()]
        exports = []

        def imported(m):
            return f"const {m[1]} = {module(m[3])}.default;\n" if m[1] else f"const {{{m[2]}}} = {module(m[3])};\n"

        def passed_on(m):
            exports.extend(m[1].replace(" ", "").split(","))
            return f"const {{{m[1]}}} = {module(m[2])};\n"

        code = REEXPORT.sub(passed_on, IMPORT.sub(imported, code))
        exports += EXPORT.findall(code)
        code = EXPORT.sub("", code)
        if "\nexport default " in code:
            code = code.replace("\nexport default ", "\nconst exported = ", 1)
            exports.append("default: exported")
        if left := re.search(r"^(?:import|export)\b.*", code, re.M):
            raise SystemExit(f"{path}: the bundler does not know this form: {left[0]}")
        names[path] = f"module{len(names)}"
        order.append(f"const {names[path]} = (() => {{ // {path.parent.name}/{path.name}\n{code}return {{{', '.join(exports)}}};\n}})();\n")
        return names[path]

    add(entry.resolve())
    return "(() => {\n" + "".join(order) + "})();\n"
