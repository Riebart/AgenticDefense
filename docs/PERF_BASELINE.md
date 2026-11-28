# Performance baseline procedure

This is informational. It does not change gameplay unless the page is opened with `?perf=1`. Do not treat a single machine trace as a release gate until run-to-run variation is visible in the report.

The measurement branch records script phase time and entity/helper counts. Allocation, GC, raster, and compositing still require a browser Performance trace. Those do not appear in `window.__perf.report()`.

## Commands

Build the single page, then open it from a local file or a local static server. Record the commit, browser, device, viewport, device pixel ratio, seed, and duration from the report object.

```bash
python tools/build_index.py --write
python -m http.server 8765
```

Landing, five runs, 120 warmup frames and 600 measured frames:

```text
http://127.0.0.1:8765/index.html?perf=1&scenario=landing&seed=20261128&runs=5&warmup=120&frames=600
```

Ordinary seeded play: add `&scenario=seeded`, click Start, and leave the run alone until the console prints `[perf] complete`.

Representative busy play: add `&scenario=busy`, then buy the usual first defenders and let holes accumulate. This is a manual scene, not a stress fixture.

Game over: add `&scenario=game-over` and keep the failure screen up for the armed frame count.

Audio off is diagnostic only: add `&audio=0`. Repeat the same scene with audio left on. High DPR is also diagnostic: repeat on a 1x display and a 2x display, or with browser device emulation. The code does not change the canvas backing store.

Stress fixture, labeled separately from play:

```js
__perf.stress()
__perf.arm({ scenario: 'stress', warmup: 120, frames: 600, runs: 5 })
```

After the console reports completion:

```js
copy(JSON.stringify(__perf.report(), null, 2))
```

For the trace, open DevTools Performance with screenshots and memory enabled before the run. Script phases are named `perf:*`. Use the flame chart for GC and the Layers/Rendering lanes for raster and compositing.

## What is measured

`update`, `tutorial`, `render`, `economy`, `aperture`, `hud`, and each Canvas draw function are wrapped only after `?perf=1`. Helper counts include `getArenaRect`, `normToPxX`, `normToPxY`, and `planHoleAction`. Entity counts cover walls, holes, tickets, defenders, balls, particles, rings, and floating text.

Hole-growth, defender-loop, and collision time currently remain inside `update`. Splitting those inline loops is a follow-up if the update total is large enough to justify it. The report's missed-frame threshold is 25 ms.

## Results

No browser run has been captured in this commit. Do not fill median, p95, p99, or bottleneck rank from estimates.
