            /* =========================================================================
             * 14. MAIN ANIMATION LOOP (Started on window.onload)
             * ========================================================================= */
            let lastTimestamp = 0;

            function gameLoop(timestamp) {
                if (!lastTimestamp) lastTimestamp = timestamp;
                const dt = (timestamp - lastTimestamp) / 1000;
                lastTimestamp = timestamp;

                update(dt);
                render();

                requestAnimationFrame(gameLoop);
            }

            window.onload = function () {
                refreshBestLabels();
                state = createFreshState(selectedDiffKey);
                syncDiffBadge(selectedDiffKey);
                resizeCanvas();
                syncHUD(true);
                requestAnimationFrame(gameLoop);
            };
        })();
    
