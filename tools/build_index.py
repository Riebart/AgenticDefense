#!/usr/bin/env python3
"""Assemble index.html from the split source files."""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SHELL = ROOT / "src" / "index.shell.html"
CSS = ROOT / "src" / "game.css"
JS_DIR = ROOT / "src" / "js"
LEGACY_JS = JS_DIR / "game.js"
TUTORIAL = ROOT / "src" / "tutorial-lessons.html"
HTML = ROOT / "index.html"
CSS_SLOT = "    <!-- GAME_CSS:BEGIN -->\n<!-- GAME_CSS:END -->"
JS_SLOT = "    <!-- GAME_JS:BEGIN -->\n<!-- GAME_JS:END -->"
TUTORIAL_SLOT = "<!-- TUTORIAL_LESSONS:BEGIN -->\n<!-- TUTORIAL_LESSONS:END -->"


def fail(message):
    print(f"build index: {message}", file=sys.stderr)
    return 1


def javascript():
    sections = sorted(JS_DIR.glob("[0-9][0-9]-*.js"))
    if sections:
        return "\n".join(path.read_text(encoding="utf-8").strip("\n") for path in sections) + "\n"
    if LEGACY_JS.exists():
        return LEGACY_JS.read_text(encoding="utf-8").strip("\n") + "\n"
    raise FileNotFoundError("src/js")


def build():
    for path in (SHELL, CSS, TUTORIAL):
        if not path.exists():
            raise FileNotFoundError(path.relative_to(ROOT))
    shell = SHELL.read_text(encoding="utf-8")
    script = f"<script>\n{javascript().strip()}\n</script>"
    tutorial = TUTORIAL.read_text(encoding="utf-8").strip("\n")
    style = "<style>\n" + CSS.read_text(encoding="utf-8").strip("\n") + "\n</style>"
    for slot, text in ((CSS_SLOT, style), (JS_SLOT, script), (TUTORIAL_SLOT, tutorial)):
        if shell.count(slot) != 1:
            raise ValueError("missing source slot")
        shell = shell.replace(slot, text, 1)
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
