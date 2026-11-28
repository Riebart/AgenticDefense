            /* =========================================================================
             * 14. OPT-IN JIT TUTORIAL CONTROLLER
             * ========================================================================= */
            const TUTORIAL_PREF_KEY = 'ai_hacker_defender_tutorial_opt_in';
            const TUTORIAL_REGISTRY = [
                { id: 'buy-human', priority: 10 },
                { id: 'buy-ai', priority: 20 },
                { id: 'buy-wall', priority: 30 }
            ];

            let tutorialRunEnabled = false;
            const tutorialSeen = new Set();
            const tutorialQueue = [];
            let tutorialActiveId = null;
            let tutorialReturnFocus = null;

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

            function tutorialEligible(st, id) {
                if (id === 'buy-human') return purchaseOffer(st, 'human').affordable;
                if (id === 'buy-ai') return purchaseOffer(st, 'ai').affordable;
                if (id === 'buy-wall') return purchaseOffer(st, 'wall').affordable;
                return false;
            }

            function loadTutorialPref() {
                try {
                    return localStorage.getItem(TUTORIAL_PREF_KEY) === '1';
                } catch (_) {
                    return false;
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
                tutorialQueue.length = 0;
                tutorialActiveId = null;
                const modal = tutorialModal();
                if (modal) modal.classList.add('hidden');
            }

            function tutorialBeginRun() {
                tutorialResetRun();
                const box = document.getElementById('tutorial-opt-in');
                tutorialRunEnabled = Boolean(box && box.checked);
                if (tutorialRunEnabled) tutorialEvaluate();
            }

            function tutorialEvaluate() {
                if (!tutorialRunEnabled || gameMode !== 'playing' || !state) return;
                const fresh = [];
                for (const entry of TUTORIAL_REGISTRY) {
                    if (tutorialSeen.has(entry.id) || tutorialQueue.includes(entry.id) || tutorialActiveId === entry.id) continue;
                    if (!tutorialLessonCopy(entry.id)) continue;
                    if (tutorialEligible(state, entry.id)) fresh.push(entry);
                }
                fresh.sort((a, b) => a.priority - b.priority);
                for (const entry of fresh) tutorialQueue.push(entry.id);
                if (!tutorialActiveId && tutorialQueue.length) tutorialOpenNext();
            }

            function tutorialOpenNext() {
                while (tutorialQueue.length) {
                    const id = tutorialQueue.shift();
                    const lesson = tutorialLessonCopy(id);
                    if (!lesson) {
                        tutorialSeen.add(id);
                        continue;
                    }
                    tutorialActiveId = id;
                    tutorialSeen.add(id);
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
                    return;
                }
                tutorialResume();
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
            }

            function tutorialContinue() {
                tutorialActiveId = null;
                if (tutorialQueue.length) tutorialOpenNext();
                else tutorialResume();
            }

            function tutorialDisableForRun() {
                tutorialRunEnabled = false;
                tutorialQueue.length = 0;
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
