#!/usr/bin/env python3
"""Rank phases in a browser perf JSON report. Does not invent measurements."""
import json
import sys
from pathlib import Path

def main():
    if len(sys.argv) != 2:
        print('usage: python tools/summarize_perf.py perf-report.json', file=sys.stderr)
        return 1
    report = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
    print(f"scenario={report.get('scenario')} runs={report.get('runCount')} dpr={report.get('dpr')} audioOff={report.get('audioOff')}")
    print(f"median variation ms={report.get('medianVariationMs')} splitError={report.get('splitError') or 'none'}")
    if report.get('splitError'):
        print('phase split failed; hole-growth, defenders, collision, and hud blocks were not separated')
    totals = {}
    for run in report.get('runs', []):
        summary = run.get('summary', {})
        print(
            f"run {run.get('index')}: median={summary.get('medianMs')} "
            f"p95={summary.get('p95Ms')} p99={summary.get('p99Ms')} "
            f"missed={summary.get('missedFrameRate')}"
        )
        for name, phase in run.get('phases', {}).items():
            totals[name] = totals.get(name, 0) + phase.get('ms', 0)
    ranked = sorted(totals, key=totals.get, reverse=True)
    print('phase rank by summed ms:')
    for name in ranked:
        print(f"  {name}: {totals[name]:.3f}")
    print('informational only; do not treat this as a release gate')
    return 0

if __name__ == '__main__':
    sys.exit(main())
