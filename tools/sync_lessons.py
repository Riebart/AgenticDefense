#!/usr/bin/env python3
"""Validate tutorial lessons in NEW_PLAYER_GUIDE.md.

The guide is the only lesson source. index.html is produced by
tools/build_index.py, which embeds the generated lesson block. This script
does not write a checked-in fragment.

    python tools/sync_lessons.py --check
"""

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GUIDE = ROOT / "NEW_PLAYER_GUIDE.md"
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
    parser.add_argument("--check", action="store_true", required=True)
    parser.add_argument("--registry", type=Path, default=ROOT / "tutorial_registry.json")
    args = parser.parse_args()
    parsed = parse_guide(GUIDE.read_text(encoding="utf-8"))
    if isinstance(parsed, int):
        return parsed
    registry_result = check_registry(parsed, args.registry)
    if registry_result:
        return registry_result
    print(f"{len(parsed)} lessons valid")
    return 0


if __name__ == "__main__":
    sys.exit(main())
