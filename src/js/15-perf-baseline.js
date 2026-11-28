            /* =========================================================================
             * 14b. OPT-IN PERFORMANCE BASELINE (no effect unless ?perf=1)
             * ========================================================================= */
            let perfOn = false;
            let perfScenario = 'unlabeled';
            let perfSeed = null;
            let perfAudioOff = false;
            let perfAudioSuspended = false;
            let perfWarmupLeft = 0;
            let perfRunFrames = 0;
            let perfRunsLeft = 0;
            let perfRunIndex = 0;
            let perfLastFrame = 0;
            let perfMissLimitMs = 25;
            let perfSplitError = '';
            const perfIntervals = [];
            const perfPhases = {};
            const perfCounts = {};
            const perfEntities = [];
            const perfRuns = [];
            const perfLongTasks = [];
            const perfStack = [];
            const perfArmState = { warmup: 120, frames: 600 };

            function perfBegin(name) {
                if (!perfOn) return;
                perfStack.push({ name: name, t: performance.now() });
                performance.mark('perf:' + name + ':start');
            }

            function perfEnd(name) {
                if (!perfOn) return;
                const top = perfStack.pop();
                if (!top) return;
                const row = perfPhases[top.name] || (perfPhases[top.name] = { ms: 0, n: 0 });
                row.ms += performance.now() - top.t;
                row.n += 1;
                performance.mark('perf:' + top.name + ':end');
                try {
                    performance.measure('perf:' + top.name, 'perf:' + top.name + ':start', 'perf:' + top.name + ':end');
                } catch (error) {
                    perfCounts.measureErrors = (perfCounts.measureErrors || 0) + 1;
                }
            }

            function perfCount(name) {
                if (!perfOn) return;
                perfCounts[name] = (perfCounts[name] || 0) + 1;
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

            function perfSplice(source, needle, insert) {
                if (source.indexOf(needle) < 0) throw new Error('missing phase marker: ' + needle);
                return source.replace(needle, insert);
            }

            function perfRewriteUpdate() {
                let source = update.toString();
                source = perfSplice(source, '// 7. Holes:', "perfBegin('hole-growth');\n                try {\n                // 7. Holes:");
                source = perfSplice(source, '// 8. Defenders:', "} finally { perfEnd('hole-growth'); }\n                // 8. Defenders:");
                source = perfSplice(
                    source,
                    'const arena = getArenaRect();',
                    "const arena = getArenaRect();\n                perfBegin('defenders');\n                try {"
                );
                source = perfSplice(source, '// Sync live collision', "} finally { perfEnd('defenders'); }\n                perfBegin('aperture');\n                try {\n                // Sync live collision");
                source = perfSplice(source, '// 9. Balls:', "} finally { perfEnd('aperture'); }\n                perfBegin('collision');\n                try {\n                // 9. Balls:");
                source = perfSplice(source, '// Track hovered hole', "} finally { perfEnd('collision'); }\n                perfBegin('hud');\n                try {\n                // Track hovered hole");
                source = perfSplice(
                    source,
                    'syncHUD(false);\n                }\n            }',
                    "syncHUD(false);\n                }\n                } finally { perfEnd('hud'); }\n            }"
                );
                update = eval('(' + source + ')');
            }

            function perfInstallWrappers() {
                try {
                    perfRewriteUpdate();
                } catch (error) {
                    perfSplitError = String(error && error.message || error);
                }
                computeEconomicBreakdown = perfWrap(computeEconomicBreakdown, 'computeEconomicBreakdown', 'economy');
                updateHoleLiveAperture = perfWrap(updateHoleLiveAperture, 'updateHoleLiveAperture');
                syncHUD = perfWrap(syncHUD, 'syncHUD');
                tutorialEvaluate = perfWrap(tutorialEvaluate, 'tutorialEvaluate', 'tutorial');
                if (typeof tutorialOpen === 'function') tutorialOpen = perfWrap(tutorialOpen, 'tutorialOpen', 'tutorial-modal');
                update = perfWrap(update, 'update', 'update');
                render = perfWrap(render, 'render', 'render');
                getArenaRect = perfWrap(getArenaRect, 'getArenaRect');
                normToPxX = perfWrap(normToPxX, 'normToPxX');
                normToPxY = perfWrap(normToPxY, 'normToPxY');
                planHoleAction = perfWrap(planHoleAction, 'planHoleAction');
                if (typeof getHolePatchingDefenders === 'function') {
                    getHolePatchingDefenders = perfWrap(getHolePatchingDefenders, 'getHolePatchingDefenders');
                }
                if (typeof getMaxAllowedHoleSizeAt === 'function') {
                    getMaxAllowedHoleSizeAt = perfWrap(getMaxAllowedHoleSizeAt, 'getMaxAllowedHoleSizeAt');
                }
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
                perfStack.length = 0;
                Object.keys(perfPhases).forEach((key) => {
                    perfPhases[key].ms = 0;
                    perfPhases[key].n = 0;
                });
                Object.keys(perfCounts).forEach((key) => {
                    perfCounts[key] = 0;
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
                    holes: holes,
                    tickets: tickets,
                    defenders: state.defenders.length,
                    balls: state.balls.length,
                    particles: state.particles.length,
                    rings: state.rings.length,
                    texts: state.floatingTexts.length
                };
            }

            function perfSnapshotRun() {
                const phases = {};
                Object.keys(perfPhases).forEach((key) => {
                    phases[key] = {
                        ms: Number(perfPhases[key].ms.toFixed(3)),
                        calls: perfPhases[key].n
                    };
                });
                perfRuns.push({
                    index: perfRunIndex,
                    scenario: perfScenario,
                    summary: perfSummarize(perfIntervals),
                    phases: phases,
                    counts: Object.assign({}, perfCounts),
                    entities: perfEntities[perfEntities.length - 1] || null
                });
            }

            function perfReport() {
                const medians = perfRuns.map((run) => run.summary.medianMs).filter((ms) => ms != null);
                const mean = medians.reduce((sum, ms) => sum + ms, 0) / Math.max(1, medians.length);
                const variance = medians.reduce((sum, ms) => sum + (ms - mean) ** 2, 0) / Math.max(1, medians.length);
                return {
                    informational: true,
                    branch: 'track-2.1-perf-baselines',
                    scenario: perfScenario,
                    seed: perfSeed,
                    splitError: perfSplitError,
                    browser: navigator.userAgent,
                    device: {
                        platform: navigator.platform,
                        hardwareConcurrency: navigator.hardwareConcurrency || null,
                        deviceMemoryGb: navigator.deviceMemory || null
                    },
                    viewport: { width: window.innerWidth, height: window.innerHeight },
                    dpr: window.devicePixelRatio,
                    audioOff: perfAudioOff,
                    missLimitMs: perfMissLimitMs,
                    warmupFrames: perfArmState.warmup,
                    durationFrames: perfArmState.frames,
                    runCount: perfRuns.length,
                    medianVariationMs: Number(Math.sqrt(variance).toFixed(3)),
                    runs: perfRuns,
                    longTasks: perfLongTasks.slice(),
                    trace: 'DevTools Performance trace is required for allocation, GC, raster, and compositing. Script phases are performance.measure entries named perf:*.'
                };
            }

            function perfSave(report) {
                const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
                const link = document.createElement('a');
                link.href = URL.createObjectURL(blob);
                link.download = 'perf-' + perfScenario + '-' + Date.now() + '.json';
                document.body.appendChild(link);
                link.click();
                link.remove();
                console.info('[perf] saved', link.download, report);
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
                perfSave(perfReport());
            }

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
                save: function () { perfSave(perfReport()); },
                stress: perfStress,
                label: function (name) { perfScenario = name; }
            };
