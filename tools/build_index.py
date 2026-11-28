#!/usr/bin/env python3
"""Assemble index.html, including tutorial lessons from the guide."""

import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
sys.path.insert(0, str(TOOLS))
import sync_lessons

ROOT = TOOLS.parent
SHELL = ROOT / "src" / "index.shell.html"
CSS = ROOT / "src" / "game.css"
JS_DIR = ROOT / "src" / "js"
LEGACY_JS = JS_DIR / "game.js"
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


def lessons():
    parsed = sync_lessons.parse_guide(sync_lessons.GUIDE.read_text(encoding="utf-8"))
    if isinstance(parsed, int):
        raise ValueError("invalid tutorial guide")
    registry = sync_lessons.check_registry(parsed, sync_lessons.ROOT / "tutorial_registry.json")
    if registry:
        raise ValueError("tutorial registry does not match the guide")
    return sync_lessons.serialize(parsed)


def build():
    for path in (SHELL, CSS, sync_lessons.GUIDE):
        if not path.exists():
            raise FileNotFoundError(path.relative_to(ROOT))
    shell = SHELL.read_text(encoding="utf-8")
    script = f"<script>\n{javascript().strip()}\n</script>"
    style = "<style>\n" + CSS.read_text(encoding="utf-8").strip("\n") + "\n</style>"
    for slot, text in ((CSS_SLOT, style), (JS_SLOT, script), (TUTORIAL_SLOT, lessons())):
        if shell.count(slot) != 1:
            raise ValueError("missing source slot")
        shell = shell.replace(slot, text, 1)
    return shell


def main():
    check = "--check" in sys.argv
    write = "--write" in sys.argv
    if check == write:
        return fail("use exactly one of --check or --write")
    try:
        built = build()
    except (FileNotFoundError, ValueError) as exc:
        return fail(str(exc))
    current = HTML.read_text(encoding="utf-8") if HTML.exists() else None
    if built == current:
        print("index.html matches the source build")
        return 0
    if check:
        return fail("index.html is stale; run python tools/build_index.py --write")
    HTML.write_text(built, encoding="utf-8", newline="\n")
    print("updated index.html")
    return 0


if __name__ == "__main__":
    sys.exit(main())
