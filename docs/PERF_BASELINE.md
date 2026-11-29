# How to run the performance profiler

The profiler is opt-in. A normal game URL does not record anything and does not change gameplay. Open the page with `?perf=1` only when you intend to measure.

Results are informational. Repeat each scene before treating a number as a baseline. Do not justify an optimization from one run, and do not fill in numbers that a browser has not produced.

## 1. Build the page

The probes are in the split source. `index.html` does not include them until you rebuild.

```bash
git checkout track-2.1-perf-baselines
python tools/build_index.py --write
python -m http.server 8765
```

Open the game through that server, not by double-clicking `index.html`. A local server keeps the download and DevTools trace attached to a normal origin.

## 2. Start a measured session

```text
http://127.0.0.1:8765/index.html?perf=1&scenario=landing&seed=20261128&runs=5&warmup=120&frames=600
```

| Parameter | Meaning |
| --- | --- |
| `perf=1` | Installs the probes. Required. |
| `scenario` | Label stored in the report: `landing`, `seeded`, `busy`, `game-over`, or `stress`. |
| `seed` | Replaces `Math.random` for this page load only. Omit it for a normal unseeded run. |
| `runs` | Number of repeated captures. Default 5. |
| `warmup` | Frames discarded at the start of each run. Default 120. |
| `frames` | Measured frames per run. Default 600. |
| `audio=0` | Suspends the audio context for an audio-off comparison. Leave it off the URL for audio on. |

The page records the browser, platform, CPU count, device memory when the browser exposes it, viewport, device pixel ratio, seed, and frame counts. It does not change the canvas backing store. For a high-DPR comparison, change the display or browser zoom and repeat the same URL.

## 3. Run each scene

Landing: use the URL above and do not press Start. The menu frame loop is the scene.

Seeded play: set `scenario=seeded`, press Start, and do not click the arena until the download starts.

Busy play: set `scenario=busy`, press Start, and make the usual first purchases. This is a manual scene, not the stress fixture.

Game over: set `scenario=game-over`, lose the run, and leave the failure screen up until the download starts.

Audio and DPR: repeat one scene with and without `audio=0`, then repeat it at device pixel ratio 1 and 2. Keep the scene label the same so the reports can be compared.

Stress is separate from play. Load any `?perf=1` page, press Start, then run this in the console before the armed frames finish:

```js
__perf.stress()
__perf.arm({ scenario: 'stress', warmup: 120, frames: 600, runs: 5 })
```

`__perf.stress()` adds extra balls and holes to the live session. Do not mix that file with a play report.

## 4. Collect the browser output

When the armed runs finish, the browser downloads `perf-<scenario>-<time>.json` and prints the same object in the console. To download the current report early:

```js
__perf.save()
```

To inspect it without downloading:

```js
__perf.report()
```

That JSON has frame-interval median, p95, p99, missed-frame rate, phase timings, helper counts, and the last entity counts. A missed frame is an interval above 25 ms.

It does not contain allocation, GC, raster, or compositing time. For those, open DevTools, choose Performance, enable screenshots and memory, and record during the run. Script phases appear as measures named `perf:update`, `perf:hole-growth`, `perf:defenders`, `perf:aperture`, `perf:collision`, `perf:hud`, `perf:economy`, `perf:tutorial`, `perf:render`, and `perf:canvas-*`.

If `splitError` is not empty, the hole-growth, defender, collision, and HUD split did not apply. Those groups are still inside `update`.

## 5. Summarize a saved report

```bash
python tools/summarize_perf.py perf-landing-TIMESTAMP.json
```

The script prints the scenario, device pixel ratio, audio flag, per-run median, p95, p99, missed-frame rate, and phases ranked by summed time. It does not call a browser and does not invent missing runs.

`update` includes the inner simulation groups. Do not add every phase together and expect that sum to equal the frame interval. Compare groups with each other, then compare repeated runs of the same scene.

Keep the JSON and the DevTools trace next to the summary. Record the commit with `git rev-parse HEAD` in the report notes. The page does not stamp the git commit itself.
