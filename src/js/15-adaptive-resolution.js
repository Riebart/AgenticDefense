            /* =========================================================================
             * 14d. ADAPTIVE CANVAS RESOLUTION
             * Keeps the canvas backing store only as large as the GPU can sustain.
             * Simulation state stays normalized [0,1]; only the render scale changes.
             *   ?res=auto     (default) step the effective DPR down by 0.05 when
             *                 gameplay frames are skipped, and probe back up after
             *                 sustained smooth play
             *   ?res=native   disabled (also the default when ?perf=1 is set)
             *   ?res=<number> fixed effective DPR, e.g. ?res=1 or ?res=0.8
             * Works by exposing the chosen level through window.devicePixelRatio, which
             * resizeCanvas() already reads, so no existing code is edited.
             * ========================================================================= */
            (function adaptiveResolution() {
                if (typeof location === 'undefined' || typeof URLSearchParams === 'undefined') return;
                const params = new URLSearchParams(location.search);
                const explicitRes = params.get('res');
                const resParam = explicitRes || (params.get('perf') === '1' ? 'native' : 'auto');

                const nativeDesc = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
                if (!nativeDesc || !nativeDesc.get) return;
                const nativeDpr = () => nativeDesc.get.call(window) || 1;

                const MIN_LEVEL = 0.5;
                const AUTO_STEP = 0.05;
                const WINDOW_FRAMES = 90;
                const WARMUP_FRAMES = 45;
                const DOWN_MISS_RATE = 0.08;
                const UP_MISS_RATE = 0.025;
                const UP_CLEAN_MS = 10000;
                const PROBE_WATCH_MS = 8000;
                const SETTINGS_KEY = 'ahd-res-settings-v1';

                const round2 = (v) => Math.round(v * 100) / 100;
                const maxLevel = () => round2(Math.min(nativeDpr(), 2));
                const clampLevel = (v) => round2(Math.max(MIN_LEVEL, Math.min(v, maxLevel())));
                const viewportArea = () => Math.max(1, (window.innerWidth || 1) * (window.innerHeight || 1));
                const storeKey = 'ahd-res-v1:' + screen.width + 'x' + screen.height + 'x' + nativeDpr();

                const isNativeForced = resParam === 'native';
                const fixedValue = parseFloat(resParam);
                const isUrlFixed = isNativeForced || (Number.isFinite(fixedValue) && fixedValue > 0);

                function loadSettings() {
                    try {
                        const raw = localStorage.getItem(SETTINGS_KEY);
                        if (!raw) return { mode: 'auto', manualLevel: maxLevel() };
                        const parsed = JSON.parse(raw);
                        const savedMode = parsed && parsed.mode === 'manual' ? 'manual' : 'auto';
                        const savedManual = parsed && Number.isFinite(parsed.manualLevel)
                            ? clampLevel(parsed.manualLevel)
                            : maxLevel();
                        return { mode: savedMode, manualLevel: savedManual };
                    } catch (_) {
                        return { mode: 'auto', manualLevel: maxLevel() };
                    }
                }

                function saveSettings(nextMode, nextManual) {
                    try {
                        localStorage.setItem(SETTINGS_KEY, JSON.stringify({
                            mode: nextMode,
                            manualLevel: clampLevel(nextManual)
                        }));
                    } catch (_) { }
                }

                function loadAutoLearned() {
                    try {
                        const raw = localStorage.getItem(storeKey);
                        if (!raw) return maxLevel();
                        if (raw.trim().startsWith('{')) {
                            const parsed = JSON.parse(raw);
                            if (parsed && Number.isFinite(parsed.level)) {
                                // Don't carry an F11/fullscreen drop into a much smaller window.
                                if (Number.isFinite(parsed.area) && parsed.area > viewportArea() * 1.35) {
                                    return maxLevel();
                                }
                                return clampLevel(parsed.level);
                            }
                        } else {
                            const saved = parseFloat(raw);
                            if (Number.isFinite(saved)) return clampLevel(saved);
                        }
                    } catch (_) { }
                    return maxLevel();
                }

                function saveAutoLearned(nextLevel) {
                    try {
                        localStorage.setItem(storeKey, JSON.stringify({
                            level: clampLevel(nextLevel),
                            area: viewportArea()
                        }));
                    } catch (_) { }
                }

                const savedSettings = loadSettings();
                let mode = isUrlFixed ? 'fixed' : savedSettings.mode;
                let manualLevel = savedSettings.manualLevel;
                let level = maxLevel();

                if (isNativeForced) {
                    level = maxLevel();
                } else if (isUrlFixed) {
                    level = clampLevel(fixedValue);
                } else if (mode === 'manual') {
                    level = clampLevel(manualLevel);
                } else {
                    level = loadAutoLearned();
                }

                if (!isNativeForced) {
                    try {
                        Object.defineProperty(window, 'devicePixelRatio', {
                            configurable: true,
                            get: () => Math.min(level, maxLevel())
                        });
                    } catch (_) {
                        return;
                    }
                }

                const listeners = new Set();
                function notify() {
                    const snap = {
                        level,
                        mode,
                        nativeDpr: nativeDpr(),
                        maxLevel: maxLevel(),
                        minLevel: MIN_LEVEL
                    };
                    listeners.forEach((fn) => {
                        try { fn(snap); } catch (_) { }
                    });
                }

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
                    cleanSince = 0;
                }

                function applyLevel(next, why, persistAuto) {
                    next = clampLevel(next);
                    if (Math.abs(next - level) < 0.005) return false;
                    level = next;
                    if (persistAuto) saveAutoLearned(level);
                    console.info('[res] ' + why + ' -> effective dpr ' + level.toFixed(2));
                    if (typeof resizeCanvas === 'function') resizeCanvas();
                    resetWindow();
                    notify();
                    return true;
                }

                window.__res = {
                    get level() { return level; },
                    get mode() { return mode; },
                    get nativeDpr() { return nativeDpr(); },
                    get maxLevel() { return maxLevel(); },
                    get minLevel() { return MIN_LEVEL; },
                    setAuto(enabled) {
                        if (isUrlFixed) return false;
                        const nextMode = enabled ? 'auto' : 'manual';
                        if (mode === nextMode) return false;
                        mode = nextMode;
                        if (mode === 'manual') {
                            manualLevel = clampLevel(level);
                        }
                        saveSettings(mode, manualLevel);
                        probing = false;
                        ceilingLevel = Infinity;
                        ceilingUntil = 0;
                        resetWindow();
                        notify();
                        return true;
                    },
                    setManualLevel(nextDpr) {
                        if (isUrlFixed) return false;
                        const clamped = clampLevel(nextDpr);
                        mode = 'manual';
                        manualLevel = clamped;
                        saveSettings('manual', manualLevel);
                        probing = false;
                        ceilingLevel = Infinity;
                        ceilingUntil = 0;
                        const changed = applyLevel(clamped, 'manual setting', false);
                        if (!changed) notify();
                        return true;
                    },
                    subscribe(fn) {
                        if (typeof fn !== 'function') return () => { };
                        listeners.add(fn);
                        return () => listeners.delete(fn);
                    }
                };

                if (isUrlFixed) return;

                function tick(now) {
                    requestAnimationFrame(tick);
                    if (document.hidden || mode !== 'auto' || typeof gameMode === 'undefined' || gameMode !== 'playing') {
                        if (last !== 0 || ringCount > 0) resetWindow();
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
                        applyLevel(level - AUTO_STEP, 'frameskips ' + Math.round(rate * 100) + '%', true);
                        return;
                    }

                    if (probing && now - probeAt > PROBE_WATCH_MS) probing = false;

                    if (rate <= UP_MISS_RATE) {
                        if (!cleanSince) cleanSince = now;
                        if (now - cleanSince >= UP_CLEAN_MS && level < maxLevel() - 0.005) {
                            const next = round2(level + AUTO_STEP);
                            const cap = now < ceilingUntil ? ceilingLevel : Infinity;
                            cleanSince = now;
                            if (next <= cap + 0.005) {
                                probing = true;
                                probeFrom = level;
                                probeAt = now;
                                applyLevel(next, 'smooth, probing up', true);
                            }
                        }
                    } else {
                        cleanSince = 0;
                    }
                }

                requestAnimationFrame(tick);
            })();
