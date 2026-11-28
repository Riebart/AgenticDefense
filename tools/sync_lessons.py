#!/usr/bin/env python3
"""Validate tutorial lessons and write the source fragment.

NEW_PLAYER_GUIDE.md is the only hand-edited prose source. --write updates
src/tutorial-lessons.html and does not modify index.html. The build workflow
publishes index.html after that fragment exists.

    python tools/sync_lessons.py --check
    python tools/sync_lessons.py --write

Later phases can pass --registry tutorial_registry.json, a JSON list of lesson
IDs or an object with a top-level "ids" array. Every registry ID must exist in
the guide. The check does not require the registry until that file exists.

getLesson(id) returns null or {id, title, inTheGame, inRealLife, why}.
Callers must use that function rather than reading the JSON block directly.
"""

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GUIDE = ROOT / "NEW_PLAYER_GUIDE.md"
HTML = ROOT / "index.html"
FRAGMENT = ROOT / "src" / "tutorial-lessons.html"
BEGIN = "<!-- TUTORIAL_LESSONS:BEGIN -->"
END = "<!-- TUTORIAL_LESSONS:END -->"
OPEN_RE = re.compile(r"<!-- lesson:([a-z0-9]+(?:-[a-z0-9]+)*) -->")
CLOSE_RE = re.compile(r"<!-- /lesson:([a-z0-9]+(?:-[a-z0-9]+)*) -->")
HEADING_RE = re.compile(r"^### (.+)$")
FIELD_RE = re.compile(r"^- \*\*(In the game|In real life|Why it works this way):\*\* (.+)$")
FIELD_KEYS = {
    "In the game": "inTheGame",
    "In real life": "inRealLife",
    "Why it works this way": "why",
}
HTML_TAG_RE = re.compile(r"</?[a-zA-Z][^>]*>")


def fail(message):
    print(f"tutorial lessons: {message}", file=sys.stderr)
    return 1


def parse_guide(text):
    lessons = []
    seen = set()
    current = None
    for line_number, line in enumerate(text.splitlines(), 1):
        opened = OPEN_RE.fullmatch(line.strip())
        closed = CLOSE_RE.fullmatch(line.strip())
        if opened:
            if current:
                return fail(f"line {line_number}: nested lesson {opened.group(1)}")
            lesson_id = opened.group(1)
            if lesson_id in seen:
                return fail(f"line {line_number}: duplicate lesson id {lesson_id}")
            seen.add(lesson_id)
            current = {"id": lesson_id, "title": "", "fields": {}, "line": line_number}
            continue
        if closed:
            if not current or closed.group(1) != current["id"]:
                return fail(f"line {line_number}: mismatched lesson close")
            missing = [name for name in FIELD_KEYS if name not in current["fields"]]
            if missing or not current["title"]:
                return fail(f"lesson {current['id']}: missing title or {', '.join(missing) or 'field'}")
            lessons.append({
                "id": current["id"],
                "title": current["title"],
                "inTheGame": current["fields"]["In the game"],
                "inRealLife": current["fields"]["In real life"],
                "why": current["fields"]["Why it works this way"],
            })
            current = None
            continue
        if not current or not line.strip():
            continue
        heading = HEADING_RE.match(line)
        if heading:
            if current["title"]:
                return fail(f"line {line_number}: extra heading in {current['id']}")
            current["title"] = heading.group(1).strip()
            continue
        field = FIELD_RE.match(line)
        if not field:
            return fail(f"line {line_number}: unsupported lesson content in {current['id']}")
        label, value = field.groups()
        if label in current["fields"]:
            return fail(f"line {line_number}: duplicate field {label}")
        value = value.strip()
        if not value or HTML_TAG_RE.search(value):
            return fail(f"line {line_number}: empty or HTML field in {current['id']}")
        current["fields"][label] = value
    if current:
        return fail(f"unclosed lesson {current['id']}")
    if not lessons:
        return fail("no lessons found")
    return lessons


def serialize(lessons):
    payload = json.dumps({"version": 1, "lessons": {lesson["id"]: lesson for lesson in lessons}}, ensure_ascii=True, separators=(",", ":"))
    payload = payload.replace("<", "\\u003c")
    function = (
        "function getLesson(id){var node=document.getElementById('tutorial-lessons');"
        "if(!node)return null;var data;try{data=JSON.parse(node.textContent);}catch(e){return null;}"
        "var lesson=data&&data.lessons&&data.lessons[id];return lesson||null;}"
    )
    return "\n".join([
        BEGIN,
        '<script id="tutorial-lessons" type="application/json">',
        payload,
        "</script>",
        "<script>",
        function,
        "</script>",
        END,
    ])


def fragment_text(lessons):
    return serialize(lessons) + "\n"


def replace_block(html, block):
    pattern = re.compile(re.escape(BEGIN) + r".*?" + re.escape(END), re.S)
    found = pattern.findall(html)
    if len(found) > 1:
        raise ValueError("multiple tutorial blocks")
    if found:
        return pattern.sub(lambda _match: block, html, count=1), True
    if "</body>" not in html:
        raise ValueError("index.html has no </body>")
    return html.replace("</body>", block + "\n</body>", 1), False


def check_registry(lessons, path):
    if not path.exists():
        return 0
    raw = json.loads(path.read_text(encoding="utf-8"))
    ids = raw["ids"] if isinstance(raw, dict) else raw
    known = {lesson["id"] for lesson in lessons}
    missing = [lesson_id for lesson_id in ids if lesson_id not in known]
    if missing:
        return fail("registry IDs missing from guide: " + ", ".join(missing))
    return 0


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true")
    mode.add_argument("--write", action="store_true")
    parser.add_argument("--registry", type=Path, default=ROOT / "tutorial_registry.json")
    args = parser.parse_args()
    parsed = parse_guide(GUIDE.read_text(encoding="utf-8"))
    if isinstance(parsed, int):
        return parsed
    registry_result = check_registry(parsed, args.registry)
    if registry_result:
        return registry_result
    block = serialize(parsed)
    text = fragment_text(parsed)
    if args.write:
        current = FRAGMENT.read_text(encoding="utf-8") if FRAGMENT.exists() else None
        if current != text:
            FRAGMENT.parent.mkdir(parents=True, exist_ok=True)
            FRAGMENT.write_text(text, encoding="utf-8", newline="\n")
            print("updated src/tutorial-lessons.html")
        else:
            print("tutorial source already matches the guide")
        return 0
    html = HTML.read_text(encoding="utf-8")
    try:
        updated, replaced = replace_block(html, block)
    except ValueError as exc:
        return fail(str(exc))
    if updated != html:
        return fail("embedded lessons are missing or stale; update the source fragment, then build index.html")
    fragment = FRAGMENT.read_text(encoding="utf-8") if FRAGMENT.exists() else ""
    if fragment != text:
        return fail("src/tutorial-lessons.html is stale; run python tools/sync_lessons.py --write")
    print(f"{len(parsed)} lessons {'replaced' if replaced else 'already embedded'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
