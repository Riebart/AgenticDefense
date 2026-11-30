            /* =========================================================================
             * 14. OPT-IN JIT TUTORIAL CONTROLLER
             * ========================================================================= */
            const TUTORIAL_PREF_KEY = 'ai_hacker_defender_tutorial_opt_in';
            const TUTORIAL_INTRO_ID = 'tutorial-tips-intro';
            const TUTORIAL_REGISTRY = [
                { id: 'core-homing', priority: 1 },
                { id: 'cve-wave', priority: 2 },
                { id: 'auto-graphics-scale', priority: 3 },
                { id: 'dispatch-basics', priority: 5 },
                { id: 'artex-scan', priority: 6 },
                { id: 'buy-human', priority: 10 },
                { id: 'buy-ai', priority: 20 },
                { id: 'buy-wall', priority: 30 },
                { id: 'worker-recall', priority: 40 },
                { id: 'queue-cancel', priority: 45 },
                { id: 'human-stamina', priority: 50 },
                { id: 'core-shield', priority: 55 },
                { id: 'human-burnout', priority: 60 },
                { id: 'ai-dispatch', priority: 65 },
                { id: 'human-ai-supervision', priority: 70 },
                { id: 'multi-ai-repair', priority: 75 },
                { id: 'queue-escrow', priority: 80 },
                { id: 'budget-breakdown', priority: 85 },
                { id: 'ai-regression', priority: 90 },
                { id: 'artex-lock', priority: 91 },
                { id: 'artex-upgrade', priority: 92 },
                { id: 'artex-multi-lock', priority: 93 },
                { id: 'artex-overdrive', priority: 94 },
                { id: 'breach-emergence', priority: 95 },
                { id: 'foothold', priority: 96 },
                { id: 'projectile-routing', priority: 97 },
                { id: 'rea-porting', priority: 98 }
            ];
            const TUTORIAL_STALE_IF_GONE = new Set(['worker-recall', 'queue-cancel']);

            let tutorialRunEnabled = false;
            const tutorialSeen = new Set();
            const tutorialFacts = new Set();
            const tutorialQueue = [];
            let tutorialActiveId = null;
            let tutorialReturnFocus = null;
            const tutorialListeners = new Set();

            function purchaseOffer(st, kind) {
                if (!st) return { price: 0, affordable: false, capped: false };
                if (kind === 'wall') {
                    const capped = st.walls.length >= MAX_WALLS;
                    const price = capped ? 0 : getNextWallPrice(st);
                    return { price, affordable: !capped && st.money >= price, capped };
                }
                const price = kind === 'ai' ? getNextAiPrice(st) : getNextHumanPrice(st);
                return { price, affordable: st.money >= price, capped: false };
            }

            function tutorialLessonCopy(id) {
                if (typeof getLesson !== 'function') return null;
                const lesson = getLesson(id);
                if (!lesson || !lesson.title || !lesson.inTheGame || !lesson.inRealLife || !lesson.why) return null;
                return lesson;
            }

            function tutorialNote(id) {
                if (!tutorialRunEnabled || !id || tutorialSeen.has(id) || tutorialActiveId === id) return;
                tutorialFacts.add(id);
            }

            function tutorialHasHuman(st) {
                return st.defenders.some((d) => d.type === 'human');
            }

            function tutorialHasAi(st) {
                return st.defenders.some((d) => d.type === 'ai');
            }

            function tutorialHasTicket(st) {
                return st.walls.some((w) => w.holes.some((h) => h.queueTickets.length > 0));
            }

            function tutorialHasRecallable(st) {
                return st.defenders.some((d) => d.state === 'moving' || d.state === 'patching');
            }

            function tutorialStillActionable(st, id) {
                if (id === 'worker-recall') return tutorialHasRecallable(st);
                if (id === 'queue-cancel') return tutorialHasTicket(st);
                return true;
            }

            function tutorialObserve(st) {
                if (window.__res && window.__res.mode === 'auto' && window.__res.level < 1.0) {
                    tutorialNote('auto-graphics-scale');
                }
                if (st.defenders.length > 0 && st.walls.length > 0) tutorialNote('dispatch-basics');
                if (tutorialHasRecallable(st)) tutorialNote('worker-recall');
                if (tutorialHasTicket(st)) tutorialNote('queue-cancel');
                if (st.defenders.some((d) => d.type === 'human' && d.state === 'patching')) tutorialNote('human-stamina');
                if (st.manualSaves > 0 || (tutorialHasHuman(st) && !getPaddleChampionHuman(st) && st.defenders.some((d) => d.type === 'human' && d.state !== 'idle'))) {
                    tutorialNote('core-shield');
                }
                if (st.humanBurnouts > 0) tutorialNote('human-burnout');
                if (st.aisBought >= 1) {
                    tutorialNote('ai-dispatch');
                    if (tutorialHasHuman(st)) tutorialNote('human-ai-supervision');
                }
                if (st.aisBought >= 2) tutorialNote('multi-ai-repair');
                if (tutorialHasTicket(st) && tutorialHasAi(st) && st.walls.some((w) => w.holes.some((h) => h.queueTickets.some((t) => t.desiredType === 'any')))) {
                    tutorialNote('queue-escrow');
                }
                if (st.wallsBought >= 1 || computeEconomicBreakdown(st).floorClamped) tutorialNote('budget-breakdown');
                if (st.aiRegressions > 0) tutorialNote('ai-regression');
                if (st.walls[0] && st.attacker.status === 'SCANNING') tutorialNote('artex-scan');
                if (st.attacker.status === 'OVERDRIVE') tutorialNote('artex-overdrive');
                if (st.attacker.lockedHoleIds.length >= 1) tutorialNote('artex-lock');
                if (st.attacker.lockedHoleIds.length >= 2) tutorialNote('artex-multi-lock');
                if (st.attacker.pellets > 1 || st.attacker.spreadDeg < INITIAL_SPREAD_DEG || st.attacker.maxTargets > 1) tutorialNote('artex-upgrade');
                if (st.cveWarnActive) tutorialNote('cve-wave');
                if (st.walls.some((w) => w.holes.some((h) => h.foothold))) tutorialNote('foothold');
            }

            function tutorialEligible(st, id) {
                if (tutorialFacts.has(id)) return tutorialStillActionable(st, id);
                if (id === 'buy-human') return purchaseOffer(st, 'human').affordable;
                if (id === 'buy-ai') return purchaseOffer(st, 'ai').affordable;
                if (id === 'buy-wall') return purchaseOffer(st, 'wall').affordable;
                return false;
            }

            function pruneTutorialQueue() {
                for (let i = tutorialQueue.length - 1; i >= 0; i--) {
                    const id = tutorialQueue[i];
                    const missing = !tutorialLessonCopy(id);
                    const stale = TUTORIAL_STALE_IF_GONE.has(id) && state && !tutorialStillActionable(state, id);
                    if (missing || stale) {
                        tutorialQueue.splice(i, 1);
                        if (stale) tutorialFacts.delete(id);
                    }
                }
            }

            function tutorialPendingCount() {
                if (!tutorialRunEnabled) return 0;
                pruneTutorialQueue();
                return tutorialQueue.length;
            }

            function notifyTutorialListeners(arrived) {
                const count = tutorialPendingCount();
                tutorialListeners.forEach((fn) => {
                    try { fn({ count, arrived: Boolean(arrived) }); } catch (_) { }
                });
            }

            function loadTutorialPref() {
                try {
                    const saved = localStorage.getItem(TUTORIAL_PREF_KEY);
                    if (saved === null) return true;
                    return saved === '1';
                } catch (_) {
                    return true;
                }
            }

            function saveTutorialPref(on) {
                try {
                    localStorage.setItem(TUTORIAL_PREF_KEY, on ? '1' : '0');
                } catch (_) {}
            }

            function tutorialModal() {
                return document.getElementById('modal-tutorial');
            }

            function tutorialResetRun() {
                tutorialRunEnabled = false;
                tutorialSeen.clear();
                tutorialFacts.clear();
                tutorialQueue.length = 0;
                tutorialActiveId = null;
                const modal = tutorialModal();
                if (modal) modal.classList.add('hidden');
                notifyTutorialListeners(false);
            }

            function tutorialPresentLesson(id) {
                const lesson = tutorialLessonCopy(id);
                if (!lesson) return false;
                tutorialActiveId = id;
                tutorialSeen.add(id);
                tutorialFacts.delete(id);
                gameMode = 'tutorial';
                clearTouchLongPress();
                clearPointerHover();
                lastTimestamp = 0;
                if (audio.ctx && audio.ctx.state === 'running') audio.ctx.suspend().catch(() => {});
                const modal = tutorialModal();
                document.getElementById('tutorial-title').textContent = lesson.title;
                document.getElementById('tutorial-game').textContent = lesson.inTheGame;
                document.getElementById('tutorial-life').textContent = lesson.inRealLife;
                document.getElementById('tutorial-why').textContent = lesson.why;
                tutorialReturnFocus = document.activeElement;
                modal.classList.remove('hidden');
                const cont = document.getElementById('btn-tutorial-continue');
                if (cont) cont.focus();
                notifyTutorialListeners(false);
                return true;
            }

            function tutorialBeginRun() {
                tutorialResetRun();
                const box = document.getElementById('tutorial-opt-in');
                tutorialRunEnabled = Boolean(box && box.checked);
                if (tutorialRunEnabled && tutorialLessonCopy(TUTORIAL_INTRO_ID)) {
                    tutorialPresentLesson(TUTORIAL_INTRO_ID);
                }
            }

            function tutorialEvaluate() {
                if (!tutorialRunEnabled || gameMode !== 'playing' || !state) return;
                tutorialObserve(state);
                const fresh = [];
                for (const entry of TUTORIAL_REGISTRY) {
                    if (tutorialSeen.has(entry.id) || tutorialQueue.includes(entry.id) || tutorialActiveId === entry.id) continue;
                    if (!tutorialLessonCopy(entry.id)) continue;
                    if (tutorialEligible(state, entry.id)) fresh.push(entry);
                }
                fresh.sort((a, b) => a.priority - b.priority);
                const before = tutorialQueue.length;
                for (const entry of fresh) tutorialQueue.push(entry.id);
                notifyTutorialListeners(tutorialQueue.length > before);
            }

            function tutorialOpenNext() {
                while (tutorialQueue.length) {
                    const id = tutorialQueue.shift();
                    if (TUTORIAL_STALE_IF_GONE.has(id) && state && !tutorialStillActionable(state, id)) {
                        tutorialFacts.delete(id);
                        continue;
                    }
                    if (tutorialPresentLesson(id)) return;
                    tutorialSeen.add(id);
                }
                tutorialResume();
            }

            function tutorialOpenFromHud() {
                if (gameMode !== 'playing' || !tutorialRunEnabled) return;
                if (tutorialActiveId) return;
                if (tutorialPendingCount() === 0) return;
                tutorialOpenNext();
            }

            function tutorialResume() {
                tutorialActiveId = null;
                const modal = tutorialModal();
                if (modal) modal.classList.add('hidden');
                if (gameMode === 'tutorial') gameMode = 'playing';
                lastTimestamp = 0;
                if (audio.enabled && audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
                const back = tutorialReturnFocus && document.contains(tutorialReturnFocus) ? tutorialReturnFocus : document.getElementById('btn-start');
                if (back && back.focus) back.focus();
                tutorialReturnFocus = null;
                if (tutorialRunEnabled) tutorialEvaluate();
                notifyTutorialListeners(false);
            }

            function tutorialContinue() {
                tutorialActiveId = null;
                if (tutorialQueue.length) tutorialOpenNext();
                else tutorialResume();
            }

            function tutorialDisableForRun() {
                tutorialRunEnabled = false;
                tutorialQueue.length = 0;
                tutorialFacts.clear();
                tutorialContinue();
            }

            function tutorialHandleKey(e) {
                const modal = tutorialModal();
                if (!modal || modal.classList.contains('hidden')) return;
                const buttons = [document.getElementById('btn-tutorial-continue'), document.getElementById('btn-tutorial-off')].filter(Boolean);
                if (e.key === 'Tab') {
                    e.preventDefault();
                    const index = Math.max(0, buttons.indexOf(document.activeElement));
                    const next = buttons[(index + (e.shiftKey ? buttons.length - 1 : 1)) % buttons.length];
                    if (next) next.focus();
                    return;
                }
                if (e.key === 'Escape') {
                    e.preventDefault();
                    tutorialContinue();
                }
            }

            window.__tutorialTips = {
                count: tutorialPendingCount,
                open: tutorialOpenFromHud,
                subscribe(fn) {
                    if (typeof fn !== 'function') return () => { };
                    tutorialListeners.add(fn);
                    return () => tutorialListeners.delete(fn);
                }
            };
