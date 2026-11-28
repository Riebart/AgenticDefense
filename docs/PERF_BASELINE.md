# Performance baseline procedure

This is informational. Gameplay is unchanged unless the page is opened with `?perf=1`. Do not rank bottlenecks or justify an optimization until the same scene has been repeated and the variation is visible.

## Build

The probes live in the split source. Rebuild before opening the page:

```bash
python tools/build_index.py --write
python -m http.server 8765
```

## Capture

Landing:

```text
http://127.0.0.1:8765/index.html?perf=1&scenario=landing&seed=20261128&runs=5&warmup=120&frames=600
```

Seeded play uses the same URL with `scenario=seeded`, then Start. Busy play uses `scenario=busy` and the normal first purchases. Game over uses `scenario=game-over` and stays on the failure screen for the armed frames. Add `audio=0` for the audio-off diagnostic and repeat the same scene with audio left on. Repeat at device pixel ratio 1 and 2 with browser display settings. The code does not change the canvas backing store.

The stress fixture is not a play scene. Start a run, then in the console:

```js
__perf.stress()
__perf.arm({ scenario: 'stress', warmup: 120, frames: 600, runs: 5 })
```

When the armed runs finish, the page downloads `perf-<scenario>-<time>.json` and prints the same object. `__perf.save()` downloads the current report early. Allocation, GC, raster, and compositing are not in that file. Record a DevTools Performance trace during the run; script phases are named `perf:*`.

## Analysis

```bash
python tools/summarize_perf.py perf-landing-TIMESTAMP.json
```

The summary prints median, p95, p99, missed-frame rate, run-to-run median variation, and phases ranked by summed time. Keep the downloaded JSON and the DevTools trace with the run. If `splitError` is set, the hole-growth, defender, collision, and HUD blocks were not separated from `update`.

`update` time includes the inner groups. Summing every phase will exceed the frame interval. Compare groups with each other, not against a total that already contains them.

## Results

No browser report is checked in with this commit. Do not fill baseline numbers from estimates.
