            /* =========================================================================
             * 15. MAIN ANIMATION LOOP (Started on window.onload)
             * ========================================================================= */
            let lastTimestamp = 0;

            function gameLoop(timestamp) {
                if (!lastTimestamp) lastTimestamp = timestamp;
                const dt = (timestamp - lastTimestamp) / 1000;
                lastTimestamp = timestamp;
                if (gameMode !== 'playing' && gameMode !== 'breaching') lastTimestamp = 0;

                if (perfOn) perfFrameStart(timestamp);
                update(dt);
                if (gameMode === 'playing') tutorialEvaluate();
                render();
                if (perfOn) perfFrameEnd(timestamp);

                requestAnimationFrame(gameLoop);
            }

            window.onload = function () {
                perfEnableFromUrl();
                if (window.__res && typeof window.__res.subscribe === 'function') {
                    window.__res.subscribe(syncSettingsModal);
                }
                syncSettingsModal();
                if (window.__tutorialTips && typeof window.__tutorialTips.subscribe === 'function') {
                    window.__tutorialTips.subscribe(syncTutorialTipsButton);
                }
                syncTutorialTipsButton();
                const tutorialBox = document.getElementById('tutorial-opt-in');
                if (tutorialBox) {
                    tutorialBox.checked = loadTutorialPref();
                    tutorialBox.addEventListener('change', () => saveTutorialPref(tutorialBox.checked));
                }
                const tutorialContinueBtn = document.getElementById('btn-tutorial-continue');
                const tutorialOffBtn = document.getElementById('btn-tutorial-off');
                if (tutorialContinueBtn) tutorialContinueBtn.addEventListener('click', tutorialContinue);
                if (tutorialOffBtn) tutorialOffBtn.addEventListener('click', tutorialDisableForRun);
                refreshBestLabels();
                state = createFreshState(selectedDiffKey);
                syncDiffBadge(selectedDiffKey);
                resizeCanvas();
                syncHUD(true);
                requestAnimationFrame(gameLoop);
            };
        })();
