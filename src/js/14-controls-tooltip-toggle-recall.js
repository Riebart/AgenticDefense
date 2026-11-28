            /* =========================================================================
             * 13. CONTROLS, TOOLTIP TOGGLE, RECALL MODE, TOUCH LONG-PRESS & RESIZE
             * ========================================================================= */
            function setEconTooltipOpen(open) {
                chipBudget.classList.toggle('open', Boolean(open));
                chipBudget.setAttribute('aria-expanded', open ? 'true' : 'false');
            }

            function setDispatchMode(mode) {
                dispatchMode = mode;
                modeButtons.human_first.className = `mode-pill ${mode === 'human_first' ? 'active-auto' : ''}`;
                modeButtons.human_only.className = `mode-pill ${mode === 'human_only' ? 'active-human' : ''}`;
                modeButtons.ai_only.className = `mode-pill ${mode === 'ai_only' ? 'active-ai' : ''}`;
                modeButtons.nearest.className = `mode-pill ${mode === 'nearest' ? 'active-nearest' : ''}`;
            }

            function setRecallMode(enabled, silent = false) {
                recallMode = Boolean(enabled);
                btnRecallMode.classList.toggle('active-recall', recallMode);
                btnRecallMode.setAttribute('aria-pressed', recallMode ? 'true' : 'false');
                canvas.classList.toggle('recall-cursor', gameMode === 'playing' && (recallMode || Boolean(pointer.hoveredDefender)));
                if (!silent) {
                    if (recallMode) {
                        audio.playCancel();
                    } else {
                        audio.playQueue();
                    }
                }
            }

            function toggleRecallMode() {
                setRecallMode(!recallMode, false);
            }

            function cycleDispatchMode() {
                const idx = DISPATCH_MODES.indexOf(dispatchMode);
                const next = DISPATCH_MODES[(idx + 1) % DISPATCH_MODES.length];
                setDispatchMode(next);
                audio.playQueue();
            }

            function clearTouchLongPress() {
                if (touchPress.timer !== null) {
                    clearTimeout(touchPress.timer);
                    touchPress.timer = null;
                }
                touchPress.active = false;
                touchPress.pointerId = null;
                touchPress.moved = false;
                touchPress.fired = false;
            }

            /**
             * Resets the arena to a clean preview state behind the Start Menu modal
             * so stale post-game breach states or CVE banners never bleed through.
             */
            function resetToStartMenu() {
                tutorialResetRun();
                gameMode = 'menu';
                clearTouchLongPress();
                clearPointerHover();
                setRecallMode(false, true);
                setEconTooltipOpen(false);
                cveBanner.style.display = 'none';
                modalPause.classList.add('hidden');
                modalGameOver.classList.add('hidden');
                modalStart.classList.remove('hidden');
                lblPause.textContent = 'PAUSE';

                state = createFreshState(selectedDiffKey);
                syncDiffBadge(selectedDiffKey);
                refreshBestLabels();
                syncHUD(true);
            }

            function startGame(diffKey = selectedDiffKey) {
                audio.ensure();
                clearTouchLongPress();
                clearPointerHover();
                setRecallMode(false, true);
                setEconTooltipOpen(false);
                state = createFreshState(diffKey);
                gameMode = 'playing';

                syncDiffBadge(diffKey);
                modalStart.classList.add('hidden');
                modalPause.classList.add('hidden');
                modalGameOver.classList.add('hidden');
                cveBanner.style.display = 'none';
                lblPause.textContent = 'PAUSE';
                tutorialBeginRun();

                triggerAlert(`${state.cfg.label} MODE — R-CLICK, HOLD, OR [R/X] TO CANCEL QUEUES & RECALL UNITS!`, 'cyan');
                syncHUD(true);
            }

            function togglePause() {
                if (gameMode === 'playing') {
                    gameMode = 'paused';
                    clearTouchLongPress();
                    clearPointerHover();
                    modalPause.classList.remove('hidden');
                    lblPause.textContent = 'RESUME';
                } else if (gameMode === 'paused') {
                    gameMode = 'playing';
                    modalPause.classList.add('hidden');
                    lblPause.textContent = 'PAUSE';
                }
            }

            function resizeCanvas() {
                const rect = stageEl.getBoundingClientRect();
                canvasW = Math.max(320, Math.floor(rect.width));
                canvasH = Math.max(220, Math.floor(rect.height));
                dpr = Math.min(window.devicePixelRatio || 1, 2);

                canvas.width = Math.floor(canvasW * dpr);
                canvas.height = Math.floor(canvasH * dpr);
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                render();
            }

            function getCanvasPoint(clientX, clientY) {
                const rect = canvas.getBoundingClientRect();
                return {
                    x: clientX - rect.left,
                    y: clientY - rect.top
                };
            }

            // Economic Breakdown Popover: tap-to-toggle on touch/click & dismiss on outside tap
            chipBudget.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = chipBudget.classList.contains('open');
                setEconTooltipOpen(!isOpen);
            });

            chipBudget.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    const isOpen = chipBudget.classList.contains('open');
                    setEconTooltipOpen(!isOpen);
                } else if (e.key === 'Escape') {
                    setEconTooltipOpen(false);
                }
            });

            document.addEventListener('pointerdown', (e) => {
                if (chipBudget.classList.contains('open') && !chipBudget.contains(e.target)) {
                    setEconTooltipOpen(false);
                }
            });

            // Gate pointer movement so modal overlays never move the Core Paddle or highlight holes
            window.addEventListener('pointermove', (e) => {
                if (gameMode !== 'playing') return;
                const pt = getCanvasPoint(e.clientX, e.clientY);
                pointer.yNorm = pxToNormY(pt.y);
            });

            canvas.addEventListener('pointermove', (e) => {
                if (gameMode !== 'playing') {
                    if (pointer.active || pointer.hovered || pointer.hoveredDefender) {
                        clearPointerHover();
                    }
                    return;
                }
                const pt = getCanvasPoint(e.clientX, e.clientY);
                pointer.px = pt.x;
                pointer.py = pt.y;
                pointer.yNorm = pxToNormY(pt.y);
                pointer.active = true;

                // Cancel pending touch long-press if finger drags beyond threshold (>12px)
                if (
                    e.pointerType === 'touch' &&
                    touchPress.active &&
                    e.pointerId === touchPress.pointerId
                ) {
                    const dist = Math.hypot(pt.x - touchPress.startX, pt.y - touchPress.startY);
                    if (dist > TOUCH_MOVE_CANCEL_PX) {
                        touchPress.moved = true;
                        if (touchPress.timer !== null) {
                            clearTimeout(touchPress.timer);
                            touchPress.timer = null;
                        }
                    }
                }
            });

            canvas.addEventListener('pointerleave', () => {
                clearPointerHover();
            });

            canvas.addEventListener('pointerdown', (e) => {
                if (gameMode !== 'playing' || e.button === 2) return;
                audio.ensure();
                const pt = getCanvasPoint(e.clientX, e.clientY);
                pointer.px = pt.x;
                pointer.py = pt.y;
                pointer.yNorm = pxToNormY(pt.y);
                pointer.active = true;

                // Touch Input: 380ms Long-Press triggers Secondary Action (isAltClick: true)
                if (e.pointerType === 'touch') {
                    clearTouchLongPress();
                    touchPress.active = true;
                    touchPress.pointerId = e.pointerId;
                    touchPress.startX = pt.x;
                    touchPress.startY = pt.y;
                    touchPress.moved = false;
                    touchPress.fired = false;

                    touchPress.timer = setTimeout(() => {
                        touchPress.timer = null;
                        if (!touchPress.active || touchPress.moved || gameMode !== 'playing') return;
                        touchPress.fired = true;
                        touchPress.lastLongPressMs = performance.now();
                        handleArenaClick(touchPress.startX, touchPress.startY, { isAltClick: true });
                    }, TOUCH_LONG_PRESS_MS);
                    return;
                }

                // Mouse / Pen Primary Click
                handleArenaClick(pt.x, pt.y, {
                    forceAltDispatch: Boolean(e.shiftKey),
                    isRecallModeClick: recallMode
                });
            });

            canvas.addEventListener('pointerup', (e) => {
                if (e.pointerType !== 'touch') return;
                if (!touchPress.active || e.pointerId !== touchPress.pointerId) return;

                const pt = getCanvasPoint(e.clientX, e.clientY);
                const wasFired = touchPress.fired;
                const wasMoved = touchPress.moved;
                clearTouchLongPress();

                if (wasFired || wasMoved || gameMode !== 'playing') return;

                handleArenaClick(pt.x, pt.y, {
                    forceAltDispatch: Boolean(e.shiftKey),
                    isRecallModeClick: recallMode
                });
            });

            canvas.addEventListener('pointercancel', (e) => {
                if (e.pointerType === 'touch' && e.pointerId === touchPress.pointerId) {
                    clearTouchLongPress();
                }
            });

            canvas.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                if (gameMode !== 'playing') return;
                // Suppress synthetic contextmenu emitted right after a touch long-press
                if (performance.now() - touchPress.lastLongPressMs < 650) return;
                audio.ensure();
                const pt = getCanvasPoint(e.clientX, e.clientY);
                pointer.px = pt.x;
                pointer.py = pt.y;
                pointer.yNorm = pxToNormY(pt.y);
                pointer.active = true;
                handleArenaClick(pt.x, pt.y, { isAltClick: true });
            });

            // Interactive Roster Strip: Click/Tap any active ('moving' or 'patching') pill to recall that exact unit
            rosterStrip.addEventListener('click', (e) => {
                if (gameMode !== 'playing' || !state) return;
                const pill = e.target.closest('.roster-pill.recallable');
                if (!pill) return;
                const defId = parseInt(pill.dataset.recallId, 10);
                if (!Number.isFinite(defId)) return;
                const def = state.defenders.find((d) => d.id === defId);
                if (def) {
                    audio.ensure();
                    recallDefender(state, def);
                }
            });

            diffCards.forEach((card) => {
                card.addEventListener('click', () => {
                    diffCards.forEach((c) => c.classList.remove('selected'));
                    card.classList.add('selected');
                    selectedDiffKey = card.dataset.diff;
                    audio.ensure();
                    audio.playQueue();

                    if (gameMode === 'menu') {
                        state = createFreshState(selectedDiffKey);
                        syncDiffBadge(selectedDiffKey);
                        syncHUD(true);
                    }
                });
            });

            Object.entries(modeButtons).forEach(([modeKey, btn]) => {
                btn.addEventListener('click', () => {
                    setDispatchMode(modeKey);
                    audio.playQueue();
                });
            });

            btnRecallMode.addEventListener('click', () => {
                audio.ensure();
                toggleRecallMode();
            });

            btnBuyHuman.addEventListener('click', () => buyDefender('human'));
            btnBuyAi.addEventListener('click', () => buyDefender('ai'));
            btnBuyWall.addEventListener('click', buyWall);

            btnStart.addEventListener('click', () => startGame(selectedDiffKey));
            btnReplay.addEventListener('click', () => startGame(state ? state.cfg.key : selectedDiffKey));
            btnMenu.addEventListener('click', resetToStartMenu);

            btnPause.addEventListener('click', togglePause);
            btnResume.addEventListener('click', togglePause);
            btnQuit.addEventListener('click', resetToStartMenu);

            btnSound.addEventListener('click', () => {
                const on = audio.toggle();
                lblSound.textContent = on ? 'SFX: ON' : 'SFX: OFF';
            });

            window.addEventListener('keydown', (e) => {
                if (gameMode === 'tutorial') {
                    tutorialHandleKey(e);
                    const modal = document.getElementById('modal-tutorial');
                    const inDialog = modal && modal.contains(document.activeElement);
                    if (!(inDialog && (e.key === 'Enter' || e.code === 'Space' || e.key === ' '))) e.preventDefault();
                    return;
                }
                if (e.repeat) return;
                const key = e.key.toLowerCase();

                if (e.code === 'Space' || key === ' ') {
                    if (gameMode === 'playing' || gameMode === 'paused') {
                        e.preventDefault();
                        togglePause();
                    }
                } else if (key === 'm') {
                    const on = audio.toggle();
                    lblSound.textContent = on ? 'SFX: ON' : 'SFX: OFF';
                } else if (key === 'r' || key === 'x') {
                    if (gameMode === 'playing' || gameMode === 'paused') {
                        audio.ensure();
                        toggleRecallMode();
                    }
                } else if (key === 'w') {
                    buyWall();
                } else if (key === 'd' || key === 'h') {
                    buyDefender('human');
                } else if (key === 'a') {
                    buyDefender('ai');
                } else if (e.key === 'Tab') {
                    if (gameMode === 'playing' || gameMode === 'paused') {
                        e.preventDefault();
                        cycleDispatchMode();
                    }
                }
            });

            window.addEventListener('resize', resizeCanvas);
