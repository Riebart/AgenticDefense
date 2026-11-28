#!/usr/bin/env python3
"""Extract editable sources from index.html without modifying it.

Writes src/index.shell.html, src/game.css, and src/js/game.js. If the generated
tutorial block is present, also writes src/tutorial-lessons.html. Exits without
writing when the shell already exists, so the workflow is one-shot.
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "index.html"
SHELL = ROOT / "src" / "index.shell.html"
CSS = ROOT / "src" / "game.css"
JS = ROOT / "src" / "js" / "game.js"
TUTORIAL = ROOT / "src" / "tutorial-lessons.html"
TUTORIAL_RE = re.compile(
    r"<!-- TUTORIAL_LESSONS:BEGIN -->.*?<!-- TUTORIAL_LESSONS:END -->",
    re.S,
)
STYLE_RE = re.compile(r"<style\b[^>]*>.*?</style>", re.S)
SCRIPT_RE = re.compile(r"<script\b([^>]*)>(.*?)</script>", re.S)


def fail(message):
    print(f"split index: {message}", file=sys.stderr)
    return 1


def inner(tag, block):
    match = re.search(rf"<{tag}\b[^>]*>(.*)</{tag}>", block, re.S)
    if not match:
        raise ValueError(f"could not read {tag} contents")
    return match.group(1).strip("\n") + "\n"


def main():
    if SHELL.exists():
        print("src/index.shell.html already exists; split already completed")
        return 0
    html = HTML.read_text(encoding="utf-8")
    style = STYLE_RE.search(html)
    if not style:
        return fail("no style block found")
    tutorial = TUTORIAL_RE.search(html)
    searchable = html[: tutorial.start()] + html[tutorial.end() :] if tutorial else html
    offset = 0 if not tutorial or style.start() < tutorial.start() else tutorial.end() - tutorial.start()
    if tutorial and style.start() > tutorial.start():
        return fail("style block is inside the tutorial block")
    scripts = []
    for match in SCRIPT_RE.finditer(searchable):
        attrs = match.group(1).lower()
        body = match.group(2)
        if "application/json" in attrs or "tutorial-lessons" in attrs:
            continue
        if "function getlesson" in body.lower() and len(body) < 800:
            continue
        scripts.append(match)
    large = [match for match in scripts if len(match.group(2)) > 1000]
    if len(large) != 1:
        return fail(f"expected one game script, found {len(large)} large scripts")
    game = large[0]
    shell = html
    replacements = [
        (style.start(), style.end(), "<!-- GAME_CSS:BEGIN -->\n<!-- GAME_CSS:END -->"),
        (game.start(), game.end(), "<!-- GAME_JS:BEGIN -->\n<!-- GAME_JS:END -->"),
    ]
    if tutorial:
        replacements.append(
            (tutorial.start(), tutorial.end(), "<!-- TUTORIAL_LESSONS:BEGIN -->\n<!-- TUTORIAL_LESSONS:END -->")
        )
    for start, end, text in sorted(replacements, reverse=True):
        shell = shell[:start] + text + shell[end:]
    SHELL.parent.mkdir(parents=True, exist_ok=True)
    JS.parent.mkdir(parents=True, exist_ok=True)
    CSS.write_text(inner("style", style.group(0)), encoding="utf-8", newline="\n")
    JS.write_text(inner("script", game.group(0)), encoding="utf-8", newline="\n")
    SHELL.write_text(shell, encoding="utf-8", newline="\n")
    if tutorial:
        TUTORIAL.write_text(tutorial.group(0) + "\n", encoding="utf-8", newline="\n")
    print(f"wrote {CSS.relative_to(ROOT)}, {JS.relative_to(ROOT)}, and {SHELL.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
