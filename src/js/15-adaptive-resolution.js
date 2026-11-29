            /* =========================================================================
             * 14d. ADAPTIVE CANVAS RESOLUTION
             * Keeps the canvas backing store only as large as the GPU can sustain.
             * Simulation state stays normalized [0,1]; only the render scale changes.
             *   ?res=auto     (default) step the effective DPR down when frames are skipped,
             *                 and probe back up after sustained smooth play
             *   ?res=native   disabled (also the default when ?perf=1 is set)
             *   ?res=<number> fixed effective DPR, e.g. ?res=1 or ?res=0.8
             * Works by exposing the chosen level through window.devicePixelRatio, which
             * resizeCanvas() already reads, so no existing code is edited.
             * Learned level is stored per screen size + native DPR (versioned key).
             * ========================================================================= */
            (function adaptiveResolution() {
                if (typeof location === 'undefined' || typeof URLSearchParams === 'undefined') return;
                const params = new URLSearchParams(location.search);
                const resParam = params.get('res') || (params.get('perf') === '1' ? 'native' : 'auto');
                if (resParam === 'native') return;

                const nativeDesc = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
                if (!nativeDesc || !nativeDesc.get) return;
                const nativeDpr = () => nativeDesc.get.call(window) || 1;

                const MIN_LEVEL = 0.5;
                const STEP = 0.8;
                const WINDOW_FRAMES = 90;
                const WARMUP_FRAMES = 45;
                const DOWN_MISS_RATE = 0.08;
                const UP_MISS_RATE = 0.01;
                const UP_CLEAN_MS = 10000;
                const PROBE_WATCH_MS = 8000;

                const maxLevel = () => Math.min(nativeDpr(), 2);
                const clampLevel = (v) => Math.max(MIN_LEVEL, Math.min(v, maxLevel()));
                const storeKey = 'ahd-res-v1:' + screen.width + 'x' + screen.height + 'x' + nativeDpr();

                const fixedValue = parseFloat(resParam);
                const isFixed = Number.isFinite(fixedValue) && fixedValue > 0;
                let level = maxLevel();
                if (isFixed) {
                    level = clampLevel(fixedValue);
                } else {
                    try {
                        const saved = parseFloat(localStorage.getItem(storeKey));
                        if (Number.isFinite(saved)) level = clampLevel(saved);
                    } catch (_) { }
                }

                try {
                    Object.defineProperty(window, 'devicePixelRatio', {
                        configurable: true,
                        get: () => Math.min(level, maxLevel())
                    });
                } catch (_) {
                    return;
                }

                window.__res = {
                    get level() { return level; },
                    get mode() { return isFixed ? 'fixed' : 'auto'; },
                    get nativeDpr() { return nativeDpr(); }
                };
                if (isFixed) return;

                const ring = new Array(WINDOW_FRAMES).fill(0);
                const recent = [];
                let ringPos = 0;
                let ringCount = 0;
                let ringMiss = 0;
                let warm = WARMUP_FRAMES;
                let last = 0;
                let basePeriod = 16.7;
                let cleanSince = 0;
                let probing = false;
                let probeFrom = 0;
                let probeAt = 0;
                let ceilingLevel = Infinity;
                let ceilingUntil = 0;
                let backoffMs = 60000;

                function resetWindow() {
                    ring.fill(0);
                    ringPos = 0;
                    ringCount = 0;
                    ringMiss = 0;
                    warm = WARMUP_FRAMES;
                    last = 0;
                }

                function setLevel(next, why) {
                    next = clampLevel(next);
                    if (Math.abs(next - level) < 0.01) return false;
                    level = next;
                    try { localStorage.setItem(storeKey, level.toFixed(3)); } catch (_) { }
                    console.info('[res] ' + why + ' -> effective dpr ' + level.toFixed(2));
                    resizeCanvas();
                    resetWindow();
                    return true;
                }

                function tick(now) {
                    requestAnimationFrame(tick);
                    if (document.hidden) {
                        last = 0;
                        return;
                    }
                    if (!last) {
                        last = now;
                        return;
                    }
                    const dt = now - last;
                    last = now;
                    if (dt > 250) {
                        resetWindow();
                        return;
                    }
                    if (warm > 0) {
                        warm -= 1;
                        return;
                    }

                    recent.push(dt);
                    if (recent.length > 600) recent.shift();
                    if (recent.length % 120 === 0) {
                        const sorted = recent.slice().sort((a, b) => a - b);
                        basePeriod = Math.min(16.9, Math.max(6.5, sorted[Math.floor(sorted.length * 0.05)]));
                    }

                    const miss = dt > basePeriod * 1.5 ? 1 : 0;
                    ringMiss += miss - ring[ringPos];
                    ring[ringPos] = miss;
                    ringPos = (ringPos + 1) % WINDOW_FRAMES;
                    if (ringCount < WINDOW_FRAMES) ringCount += 1;
                    if (ringCount < WINDOW_FRAMES) return;

                    const rate = ringMiss / WINDOW_FRAMES;

                    if (rate >= DOWN_MISS_RATE) {
                        if (probing && now - probeAt < PROBE_WATCH_MS) {
                            ceilingLevel = probeFrom;
                            ceilingUntil = now + backoffMs;
                            backoffMs = Math.min(backoffMs * 2, 600000);
                        }
                        probing = false;
                        cleanSince = 0;
                        setLevel(level * STEP, 'frameskips ' + Math.round(rate * 100) + '%');
                        return;
                    }

                    if (probing && now - probeAt > PROBE_WATCH_MS) probing = false;

                    if (rate <= UP_MISS_RATE) {
                        if (!cleanSince) cleanSince = now;
                        if (now - cleanSince >= UP_CLEAN_MS && level < maxLevel() - 0.01) {
                            const next = level / STEP;
                            const cap = now < ceilingUntil ? ceilingLevel : Infinity;
                            cleanSince = now;
                            if (next <= cap + 0.01) {
                                probing = true;
                                probeFrom = level;
                                probeAt = now;
                                setLevel(next, 'smooth, probing up');
                            }
                        }
                    } else {
                        cleanSince = 0;
                    }
                }

                requestAnimationFrame(tick);
            })();
