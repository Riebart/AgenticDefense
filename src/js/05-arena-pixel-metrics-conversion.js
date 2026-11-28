            /* =========================================================================
             * 4. ARENA PIXEL METRICS & CONVERSION HELPERS
             * ========================================================================= */
            let canvasW = 960;
            let canvasH = 540;
            let dpr = 1;

            const ARENA_TOP_PX = 38;
            const ARENA_BOT_PAD_PX = 14;

            function getArenaRect() {
                const top = ARENA_TOP_PX;
                const bottom = Math.max(top + 180, canvasH - ARENA_BOT_PAD_PX);
                return {
                    left: 0,
                    right: canvasW,
                    top,
                    bottom,
                    width: canvasW,
                    height: bottom - top
                };
            }

            function normToPxX(xNorm) {
                return xNorm * canvasW;
            }

            function normToPxY(yNorm) {
                const r = getArenaRect();
                return r.top + yNorm * r.height;
            }

            function pxToNormY(py) {
                const r = getArenaRect();
                return Math.max(0, Math.min(1, (py - r.top) / Math.max(1, r.height)));
            }

            function getBallRadiusPx() {
                return Math.max(4.2, Math.min(6, canvasH * 0.01));
            }

            function formatTime(sec) {
                const s = Math.max(0, sec);
                const mins = Math.floor(s / 60);
                const rem = s % 60;
                const whole = Math.floor(rem);
                const tenths = Math.floor((rem - whole) * 10);
                return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
            }

            function getBestTime(diffKey) {
                try {
                    const val = parseFloat(localStorage.getItem(STORAGE_PREFIX + diffKey));
                    return Number.isFinite(val) ? val : 0;
                } catch (_) {
                    return 0;
                }
            }

            function saveBestTime(diffKey, sec) {
                try {
                    const prev = getBestTime(diffKey);
                    if (sec > prev) {
                        localStorage.setItem(STORAGE_PREFIX + diffKey, sec.toFixed(2));
                        return { isNew: true, best: sec };
                    }
                    return { isNew: false, best: prev };
                } catch (_) {
                    return { isNew: false, best: sec };
                }
            }

            function refreshBestLabels() {
                ['easy', 'medium', 'hard'].forEach((k) => {
                    const el = document.getElementById(`best-${k}`);
                    const best = getBestTime(k);
                    if (el) el.textContent = best > 0 ? `BEST ${formatTime(best)}` : 'BEST --:--';
                });
            }

            function syncDiffBadge(diffKey) {
                const cfg = DIFFICULTIES[diffKey] || DIFFICULTIES.medium;
                hudDiff.textContent = cfg.label;
                hudDiff.className = 'diff-badge';
                if (diffKey === 'easy') hudDiff.classList.add('easy');
                else if (diffKey === 'hard') hudDiff.classList.add('hard');
            }
