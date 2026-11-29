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

            let settingsPrevMode = null;
            let settingsReturnFocus = null;

            function syncSettingsModal() {
                const autoBox = document.getElementById('setting-res-auto');
                const slider = document.getElementById('setting-res-slider');
                const readout = document.getElementById('setting-res-readout');
                const nativeLbl = document.getElementById('setting-res-native-lbl');
                const res = window.__res;
                if (!autoBox || !slider || !readout) return;
                if (!res) {
                    autoBox.checked = true;
                    autoBox.disabled = true;
                    slider.disabled = true;
                    readout.textContent = 'Native';
                    return;
                }
                const maxVal = res.maxLevel || 2;
                const minVal = res.minLevel || 0.5;
                slider.min = String(minVal);
                slider.max = String(maxVal);
                if (nativeLbl) nativeLbl.textContent = `${maxVal.toFixed(2).replace(/\.00$/, '')}× (Native)`;

                const isFixed = res.mode === 'fixed';
                const isAuto = res.mode === 'auto';
                autoBox.checked = isAuto;
                autoBox.disabled = isFixed;
                slider.disabled = isAuto || isFixed;
                slider.value = String(Math.max(minVal, Math.min(maxVal, res.level)));

                const lvlTxt = `${res.level.toFixed(2)}×`;
                if (isFixed) readout.textContent = `Locked (${lvlTxt})`;
                else if (isAuto) readout.textContent = `Auto (${lvlTxt})`;
                else if (Math.abs(res.level - maxVal) < 0.01) readout.textContent = `Native (${lvlTxt})`;
                else readout.textContent = `Manual (${lvlTxt})`;
            }

            function openSettingsModal() {
                const modal = document.getElementById('modal-settings');
                if (!modal || !modal.classList.contains('hidden')) return;
                settingsPrevMode = gameMode;
                settingsReturnFocus = document.activeElement;
                setEconTooltipOpen(false);
                clearTouchLongPress();
                clearPointerHover();
                if (gameMode === 'playing') {
                    gameMode = 'settings';
                    lastTimestamp = 0;
                    if (audio.ctx && audio.ctx.state === 'running') audio.ctx.suspend().catch(() => {});
                }
                syncSettingsModal();
                modal.classList.remove('hidden');
                const closeBtn = document.getElementById('btn-settings-close');
                if (closeBtn) closeBtn.focus();
            }

            function closeSettingsModal() {
                const modal = document.getElementById('modal-settings');
                if (!modal || modal.classList.contains('hidden')) return;
                modal.classList.add('hidden');
                if (gameMode === 'settings') {
                    gameMode = settingsPrevMode || 'playing';
                    lastTimestamp = 0;
                    if (audio.enabled && audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
                }
                settingsPrevMode = null;
                const back = settingsReturnFocus && document.contains(settingsReturnFocus)
                    ? settingsReturnFocus
                    : document.getElementById('btn-settings');
                if (back && back.focus) back.focus();
                settingsReturnFocus = null;
            }

            function syncTutorialTipsButton(update = {}) {
                const btn = document.getElementById('btn-tutorial-tips');
                if (!btn) return;
                const tips = window.__tutorialTips;
                const pending = typeof update.count === 'number'
                    ? update.count
                    : (tips && typeof tips.count === 'function' ? tips.count() : 0);
                const arrived = Boolean(update.arrived);

                btn.classList.toggle('has-tips', pending > 0);
                btn.setAttribute('aria-disabled', pending > 0 ? 'false' : 'true');
                btn.title = pending > 0
                    ? `${pending} tutorial tip${pending === 1 ? '' : 's'} available`
                    : 'No tutorial tips available';

                if (arrived && pending > 0) {
                    btn.classList.remove('tips-arrived');
                    void btn.offsetWidth;
                    btn.classList.add('tips-arrived');
                }
            }

            /**
             * Resets the arena to a clean preview state behind the Start Menu modal
             * so stale post-game breach states or CVE banners never bleed through.
             */
            function resetToStartMenu() {
                tutorialResetRun();
                const settingsModal = document.getElementById('modal-settings');
                if (settingsModal) settingsModal.classList.add('hidden');
                settingsPrevMode = null;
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

            const btnSettings = document.getElementById('btn-settings');
            const btnSettingsClose = document.getElementById('btn-settings-close');
            const settingResAuto = document.getElementById('setting-res-auto');
            const settingResSlider = document.getElementById('setting-res-slider');
            const btnTutorialTips = document.getElementById('btn-tutorial-tips');
            if (btnSettings) btnSettings.addEventListener('click', openSettingsModal);
            if (btnSettingsClose) btnSettingsClose.addEventListener('click', closeSettingsModal);
            if (btnTutorialTips) {
                btnTutorialTips.addEventListener('click', () => {
                    if (window.__tutorialTips) window.__tutorialTips.open();
                });
            }
            if (settingResAuto) {
                settingResAuto.addEventListener('change', () => {
                    if (!window.__res) return;
                    if (settingResAuto.checked) {
                        window.__res.setAuto(true);
                    } else {
                        const snapped = Math.round(window.__res.level * 10) / 10;
                        window.__res.setManualLevel(snapped);
                    }
                    syncSettingsModal();
                });
            }
            if (settingResSlider) {
                settingResSlider.addEventListener('input', () => {
                    if (!window.__res || settingResSlider.disabled) return;
                    const val = parseFloat(settingResSlider.value);
                    if (Number.isFinite(val)) {
                        window.__res.setManualLevel(val);
                        syncSettingsModal();
                    }
                });
            }

            btnSound.addEventListener('click', () => {
                const on = audio.toggle();
                lblSound.textContent = on ? 'SFX: ON' : 'SFX: OFF';
            });

            window.addEventListener('keydown', (e) => {
                const settingsModal = document.getElementById('modal-settings');
                if (settingsModal && !settingsModal.classList.contains('hidden')) {
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        closeSettingsModal();
                    }
                    return;
                }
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
