#!/usr/bin/env python3
"""Assemble index.html from the split source files.

This is the inverse of tools/split_index.py. It does not change gameplay files
unless --write is given, and it reports when the published file is unchanged.
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SHELL = ROOT / "src" / "index.shell.html"
CSS = ROOT / "src" / "game.css"
JS = ROOT / "src" / "js" / "game.js"
TUTORIAL = ROOT / "src" / "tutorial-lessons.html"
HTML = ROOT / "index.html"
CSS_SLOT = "    <!-- GAME_CSS:BEGIN -->\n<!-- GAME_CSS:END -->"
JS_SLOT = "    <!-- GAME_JS:BEGIN -->\n<!-- GAME_JS:END -->"
TUTORIAL_SLOT = "<!-- TUTORIAL_LESSONS:BEGIN -->\n<!-- TUTORIAL_LESSONS:END -->"


def fail(message):
    print(f"build index: {message}", file=sys.stderr)
    return 1


def wrapped(tag, path):
    body = path.read_text(encoding="utf-8").strip("\n")
    return f"<{tag}>\n{body}\n</{tag}>"


def build():
    for path in (SHELL, CSS, JS, TUTORIAL):
        if not path.exists():
            raise FileNotFoundError(path.relative_to(ROOT))
    shell = SHELL.read_text(encoding="utf-8")
    for slot, text in (
        (CSS_SLOT, wrapped("style", CSS)),
        (JS_SLOT, wrapped("script", JS)),
        (TUTORIAL_SLOT, TUTORIAL.read_text(encoding="utf-8").strip("\n")),
    ):
        if shell.count(slot) != 1:
            raise ValueError(f"expected one slot for {slot.splitlines()[0]}")
        shell = shell.replace(slot, text, 1)
    if "<!-- GAME_CSS:BEGIN -->" in shell or "<!-- GAME_JS:BEGIN -->" in shell:
        raise ValueError("source slots remain in the built file")
    return shell


def main():
    if "--write" not in sys.argv:
        return fail("use --write to publish index.html")
    try:
        built = build()
    except (FileNotFoundError, ValueError) as exc:
        return fail(str(exc))
    current = HTML.read_text(encoding="utf-8") if HTML.exists() else None
    if built == current:
        print("index.html already matches the source build")
        return 0
    HTML.write_text(built, encoding="utf-8", newline="\n")
    print("updated index.html")
    return 0


if __name__ == "__main__":
    sys.exit(main())
