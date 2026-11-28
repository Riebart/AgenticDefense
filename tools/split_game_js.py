#!/usr/bin/env python3
"""Split src/js/game.js on its existing section banners.

Does not change behavior. Exits if numbered section files already exist.
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
JS_DIR = ROOT / "src" / "js"
SOURCE = JS_DIR / "game.js"
BANNER = re.compile(r"(?=\n            /\* ={10,}\n)")


def main():
    existing = sorted(JS_DIR.glob("[0-9][0-9]-*.js"))
    if existing:
        print("numbered game sections already exist")
        return 0
    if not SOURCE.exists():
        print("split game js: src/js/game.js is missing", file=sys.stderr)
        return 1
    text = SOURCE.read_text(encoding="utf-8")
    parts = [part.strip("\n") + "\n" for part in BANNER.split(text) if part.strip()]
    if len(parts) < 2:
        print("split game js: no section banners found", file=sys.stderr)
        return 1
    for index, part in enumerate(parts, 1):
        title = "section"
        match = re.search(r"\*\s+\d+\.\s+([^\n*]+)", part)
        if match:
            words = re.findall(r"[A-Za-z0-9]+", match.group(1).lower())[:4]
            if words:
                title = "-".join(words)
        path = JS_DIR / f"{index:02d}-{title}.js"
        path.write_text(part, encoding="utf-8", newline="\n")
        print(f"wrote {path.relative_to(ROOT)}")
    SOURCE.unlink()
    print("removed src/js/game.js")
    return 0


if __name__ == "__main__":
    sys.exit(main())
