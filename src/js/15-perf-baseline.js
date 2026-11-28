            /* =========================================================================
             * 14b. OPT-IN PERFORMANCE BASELINE (no effect unless ?perf=1)
             * ========================================================================= */
            let perfOn = false;
            let perfScenario = 'unlabeled';
            let perfSeed = null;
            let perfAudioOff = false;
            let perfAudioSuspended = false;
            let perfFrameCount = 0;
            let perfWarmupLeft = 0;
            let perfRunFrames = 0;
            let perfRunsLeft = 0;
            let perfRunIndex = 0;
            const perfIntervals = [];
            const perfPhases = {};
            const perfCounts = {};
            const perfEntities = [];
            const perfRuns = [];
            const perfLongTasks = [];
            let perfLastFrame = 0;
            let perfMissLimitMs = 25;

            function perfAdd(name, ms) {
                const row = perfPhases[name] || (perfPhases[name] = { ms: 0, n: 0 });
                row.ms += ms;
                row.n += 1;
            }

            function perfCount(name) {
                if (!perfOn) return;
                perfCounts[name] = (perfCounts[name] || 0) + 1;
            }

            function perfBegin(name) {
                if (!perfOn) return;
                performance.mark('perf:' + name + ':start');
                perfPhases[name] = perfPhases[name] || { ms: 0, n: 0, t: 0 };
                perfPhases[name].t = performance.now();
            }

            function perfEnd(name) {
                if (!perfOn) return;
                const row = perfPhases[name];
                if (!row || !row.t) return;
                row.ms += performance.now() - row.t;
                row.n += 1;
                row.t = 0;
                performance.mark('perf:' + name + ':end');
                performance.measure('perf:' + name, 'perf:' + name + ':start', 'perf:' + name + ':end');
            }

            function perfWrap(fn, countName, phaseName) {
                if (typeof fn !== 'function') return fn;
                return function perfWrapped() {
                    perfCount(countName);
                    if (!phaseName) return fn.apply(this, arguments);
                    perfBegin(phaseName);
                    try {
                        return fn.apply(this, arguments);
                    } finally {
                        perfEnd(phaseName);
                    }
                };
            }

            function perfInstallWrappers() {
                computeEconomicBreakdown = perfWrap(computeEconomicBreakdown, 'computeEconomicBreakdown', 'economy');
                updateHoleLiveAperture = perfWrap(updateHoleLiveAperture, 'updateHoleLiveAperture', 'aperture');
                syncHUD = perfWrap(syncHUD, 'syncHUD', 'hud');
                tutorialEvaluate = perfWrap(tutorialEvaluate, 'tutorialEvaluate', 'tutorial');
                update = perfWrap(update, 'update', 'update');
                render = perfWrap(render, 'render', 'render');
                getArenaRect = perfWrap(getArenaRect, 'getArenaRect');
                normToPxX = perfWrap(normToPxX, 'normToPxX');
                normToPxY = perfWrap(normToPxY, 'normToPxY');
                planHoleAction = perfWrap(planHoleAction, 'planHoleAction');
                drawArenaGrid = perfWrap(drawArenaGrid, 'drawArenaGrid', 'canvas-grid');
                drawHomeBasePaddleAndCore = perfWrap(drawHomeBasePaddleAndCore, 'drawHomeBasePaddleAndCore', 'canvas-base');
                drawWallsAndHoles = perfWrap(drawWallsAndHoles, 'drawWallsAndHoles', 'canvas-walls');
                drawHoverDispatchPreview = perfWrap(drawHoverDispatchPreview, 'drawHoverDispatchPreview', 'canvas-preview');
                drawAttacker = perfWrap(drawAttacker, 'drawAttacker', 'canvas-attacker');
                drawSynergyLinks = perfWrap(drawSynergyLinks, 'drawSynergyLinks', 'canvas-synergy');
                drawDefenders = perfWrap(drawDefenders, 'drawDefenders', 'canvas-defenders');
                drawBalls = perfWrap(drawBalls, 'drawBalls', 'canvas-balls');
                drawEffects = perfWrap(drawEffects, 'drawEffects', 'canvas-effects');
            }

            function perfQuantile(sorted, q) {
                if (!sorted.length) return null;
                const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
                return sorted[index];
            }

            function perfSummarize(intervals) {
                const sorted = intervals.slice().sort((a, b) => a - b);
                const missed = intervals.filter((ms) => ms > perfMissLimitMs).length;
                const mean = intervals.reduce((sum, ms) => sum + ms, 0) / Math.max(1, intervals.length);
                return {
                    frames: intervals.length,
                    medianMs: perfQuantile(sorted, 0.5),
                    p95Ms: perfQuantile(sorted, 0.95),
                    p99Ms: perfQuantile(sorted, 0.99),
                    missedFrames: missed,
                    missedFrameRate: missed / Math.max(1, intervals.length)
                };
            }

            function perfResetAccumulators() {
                perfIntervals.length = 0;
                perfEntities.length = 0;
                Object.keys(perfPhases).forEach((key) => { perfPhases[key].ms = 0; perfPhases[key].n = 0; });
                Object.keys(perfCounts).forEach((key) => { perfCounts[key] = 0; });
            }

            function perfSnapshotRun() {
                const summary = perfSummarize(perfIntervals);
                const phases = {};
                Object.keys(perfPhases).forEach((key) => {
                    phases[key] = { ms: Number(perfPhases[key].ms.toFixed(3)), calls: perfPhases[key].n };
                });
                perfRuns.push({
                    index: perfRunIndex,
                    scenario: perfScenario,
                    summary,
                    phases,
                    counts: Object.assign({}, perfCounts),
                    entities: perfEntities.slice(-1)[0] || null
                });
            }

            function perfSampleEntities() {
                if (!state) return null;
                let holes = 0;
                let tickets = 0;
                for (const wall of state.walls) {
                    holes += wall.holes.length;
                    for (const hole of wall.holes) tickets += hole.queueTickets.length;
                }
                return {
                    walls: state.walls.length,
                    holes,
                    tickets,
                    defenders: state.defenders.length,
                    balls: state.balls.length,
                    particles: state.particles.length,
                    rings: state.rings.length,
                    texts: state.floatingTexts.length
                };
            }

            function perfFrameStart(timestamp) {
                if (!perfOn) return;
                if (perfAudioOff && !perfAudioSuspended && audio && audio.ctx && audio.ctx.state === 'running') {
                    audio.ctx.suspend();
                    perfAudioSuspended = true;
                }
                perfLastFrame = timestamp;
            }

            function perfFrameEnd(timestamp) {
                if (!perfOn) return;
                const interval = timestamp - perfLastFrame;
                if (perfWarmupLeft > 0) {
                    perfWarmupLeft -= 1;
                    return;
                }
                perfIntervals.push(interval);
                perfEntities.push(perfSampleEntities());
                perfFrameCount += 1;
                perfRunFrames -= 1;
                if (perfRunFrames > 0) return;
                perfSnapshotRun();
                perfRunIndex += 1;
                perfRunsLeft -= 1;
                if (perfRunsLeft > 0) {
                    perfResetAccumulators();
                    perfWarmupLeft = perfArmState.warmup;
                    perfRunFrames = perfArmState.frames;
                    return;
                }
                perfOn = false;
                console.info('[perf] complete', perfReport());
            }

            const perfArmState = { warmup: 120, frames: 600 };

            function perfArm(options) {
                const params = options || {};
                perfScenario = params.scenario || perfScenario;
                perfArmState.warmup = params.warmup || 120;
                perfArmState.frames = params.frames || 600;
                perfRunsLeft = params.runs || 5;
                perfWarmupLeft = perfArmState.warmup;
                perfRunFrames = perfArmState.frames;
                perfRunIndex = 0;
                perfRuns.length = 0;
                perfResetAccumulators();
                perfOn = true;
            }

            function perfReport() {
                const medians = perfRuns.map((run) => run.summary.medianMs).filter((ms) => ms != null);
                const mean = medians.reduce((sum, ms) => sum + ms, 0) / Math.max(1, medians.length);
                const variance = medians.reduce((sum, ms) => sum + (ms - mean) ** 2, 0) / Math.max(1, medians.length);
                return {
                    informational: true,
                    commit: '837cc40dea51b958e6f6b4de347cb252feae3be7',
                    scenario: perfScenario,
                    seed: perfSeed,
                    browser: navigator.userAgent,
                    viewport: { width: window.innerWidth, height: window.innerHeight },
                    dpr: window.devicePixelRatio,
                    audioOff: perfAudioOff,
                    missLimitMs: perfMissLimitMs,
                    durationFrames: perfArmState.frames,
                    runCount: perfRuns.length,
                    medianVariationMs: Number(Math.sqrt(variance).toFixed(3)),
                    runs: perfRuns,
                    longTasks: perfLongTasks.slice(),
                    trace: 'Record a DevTools Performance trace while this run is armed. Script phases are performance.measure entries named perf:*. Allocation, GC, raster, and compositing are visible only in that trace, not in this object.'
                };
            }

            function perfStress() {
                if (!state) return;
                perfScenario = 'stress';
                for (let i = 0; i < 80; i++) {
                    spawnBallWithAngle(state, 0.18, 0.12 + (i % 12) * 0.06, 0.15, 340, [], false);
                }
                for (const wall of state.walls) {
                    for (let n = 0; n < 5; n++) {
                        spawnOrWidenHoleOnWall(state, wall, { sizeNorm: 0.09, targetYNorm: 0.12 + n * 0.16 });
                    }
                }
            }

            function perfEnableFromUrl() {
                const params = new URLSearchParams(location.search);
                if (params.get('perf') !== '1') return;
                perfInstallWrappers();
                perfSeed = params.get('seed');
                perfAudioOff = params.get('audio') === '0';
                perfScenario = params.get('scenario') || 'manual';
                if (perfSeed != null) {
                    let seed = Number(perfSeed) || 1;
                    Math.random = function () {
                        seed |= 0;
                        seed = seed + 0x6D2B79F5 | 0;
                        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
                        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
                        return ((t ^ t >>> 14) >>> 0) / 4294967296;
                    };
                }
                if (typeof PerformanceObserver === 'function') {
                    try {
                        const observer = new PerformanceObserver((list) => {
                            for (const entry of list.getEntries()) perfLongTasks.push(Number(entry.duration.toFixed(2)));
                        });
                        observer.observe({ type: 'longtask', buffered: true });
                    } catch (error) {
                        perfLongTasks.push('longtask-unavailable');
                    }
                }
                perfArm({
                    scenario: perfScenario,
                    warmup: Number(params.get('warmup')) || 120,
                    frames: Number(params.get('frames')) || 600,
                    runs: Number(params.get('runs')) || 5
                });
            }

            window.__perf = {
                arm: perfArm,
                report: perfReport,
                stress: perfStress,
                label: function (name) { perfScenario = name; }
            };
