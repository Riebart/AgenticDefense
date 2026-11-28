#!/usr/bin/env python3
"""Record committed escrow fallback on the existing hole plan. One-shot."""
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
PATH = ROOT / 'src/js/08-multi-actor-dispatching-manual.js'

def once(text, old, new, label):
    if new in text:
        print(f'already present: {label}')
        return text, False
    if old not in text:
        print(f'missing {label}', file=sys.stderr)
        sys.exit(1)
    return text.replace(old, new, 1), True

def main():
    text = PATH.read_text(encoding='utf-8')
    changed = False
    text, did = once(
        text,
        "responder: idleAi,\n                            willQueue: !idleAi,\n                            isEscrowAny: false,\n                            canAfford: true",
        "responder: idleAi,\n                            willQueue: !idleAi,\n                            isEscrowAny: false,\n                            budgetFallback: true,\n                            canAfford: true",
        'idle fallback flag',
    )
    changed |= did
    text, did = once(
        text,
        "responder: null,\n                        willQueue: true,\n                        isEscrowAny: false,\n                        canAfford: true\n                    };\n                }\n\n                return {",
        "responder: null,\n                        willQueue: true,\n                        isEscrowAny: false,\n                        budgetFallback: true,\n                        canAfford: true\n                    };\n                }\n\n                return {",
        'queued fallback flag',
    )
    changed |= did
    text, did = once(
        text,
        'state.money -= cost;\n',
        'state.money -= cost;\n                if (plan.budgetFallback || (plan.isEscrowAny && state.defenders.some((d) => d.type === \'ai\'))) {\n                    tutorialNote(\'queue-escrow\');\n                }\n',
        'committed escrow note',
    )
    changed |= did
    if changed:
        PATH.write_text(text, encoding='utf-8', newline='\n')
    return 0

if __name__ == '__main__':
    sys.exit(main())
