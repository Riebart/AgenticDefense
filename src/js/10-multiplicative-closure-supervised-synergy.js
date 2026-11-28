            /* =========================================================================
             * 9. MULTIPLICATIVE CLOSURE, SUPERVISED SYNERGY & BURNOUT ABORT
             * ========================================================================= */
            function sealHoleCleanly(st, wall, hole, byType, isSupervised = false) {
                for (const ticket of hole.queueTickets) {
                    ticket.paidCost = 0;
                }
                hole.queueTickets.length = 0;

                for (const other of st.defenders) {
                    if (other.targetHoleId === hole.id) {
                        other.paidCost = 0;
                        other.patchProgress = 0;
                        other.patchDuration = 0;
                        if (other.state === 'moving' || other.state === 'patching') {
                            other.state = 'returning';
                        }
                        other.targetWallId = null;
                        other.targetHoleId = null;
                    }
                }

                if (hole.foothold) {
                    st.shellsCleared += 1;
                    spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#ff6b00', 14, 50, 170);
                }

                wall.holes = wall.holes.filter((h) => h.id !== hole.id);

                const lockIdx = st.attacker.lockedHoleIds.indexOf(hole.id);
                if (lockIdx !== -1) {
                    st.attacker.lockedHoleIds.splice(lockIdx, 1);
                    addFloatingTextNorm(st, ATTACKER_X_NORM + 0.03, st.attacker.yNorm - 0.06, 'LOCK LOST', '#00f5d4');
                }

                if (byType === 'human') {
                    st.humanPatched += 1;
                    audio.playHumanPatchClean();
                } else {
                    st.aiPatched += 1;
                    if (isSupervised) {
                        audio.playSupervisedClean();
                    } else {
                        audio.playAiPatchClean();
                    }
                }

                const fxCol = byType === 'ai' ? '#00f5d4' : '#39ff14';
                spawnRingNorm(st, wall.xNorm, hole.yNorm, fxCol, isSupervised ? 50 : 42, 0.45);
                spawnParticlesNorm(st, wall.xNorm, hole.yNorm, fxCol, isSupervised ? 24 : 18, 50, 185);
                if (isSupervised) {
                    spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#c77dff', 10, 45, 150);
                }

                const textMsg = isSupervised
                    ? 'SUPERVISED SEAL!'
                    : byType === 'ai'
                        ? 'AI CLEAN SEAL!'
                        : 'SEALED!';

                addFloatingTextNorm(st, wall.xNorm, hole.yNorm - 0.03, textMsg, fxCol);
                rosterDirty = true;
            }

            function triggerMidWeldBurnout(st, defender, wall, hole) {
                defender.hp = 0;
                st.humanBurnouts += 1;

                const wallIdx = st.walls.indexOf(wall);
                const remainingSize = Math.max(
                    MIN_HOLE_NORM * 0.75,
                    hole.logicalSizeNorm * (1 - defender.patchProgress)
                );
                hole.logicalSizeNorm = remainingSize;
                hole.cost = computeHoleCost(hole.logicalSizeNorm, wallIdx);

                defender.paidCost = 0;
                defender.patchProgress = 0;
                defender.patchDuration = 0;
                defender.state = 'returning_burnout';
                defender.targetWallId = null;
                defender.targetHoleId = null;
                rosterDirty = true;

                updateHoleLiveAperture(st, hole);

                audio.playHumanBurnout();
                st.screenShake = Math.max(st.screenShake, 5);
                spawnRingNorm(st, wall.xNorm, hole.yNorm, '#ffbe0b', 46, 0.5);
                spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#ff1e56', 18, 45, 165);
                addFloatingTextNorm(
                    st,
                    wall.xNorm,
                    hole.yNorm - 0.035,
                    `${defender.label} BURNED OUT!`,
                    '#ffbe0b'
                );
                triggerAlert(`${defender.label} BURNED OUT MID-WELD — RETURNING TO RECHARGE!`, 'amber');
            }

            function resolveCompletedWeld(st, defender, wall, hole) {
                const wallIdx = st.walls.indexOf(wall);
                let M = 0;
                let isSupervised = false;

                if (defender.type === 'ai') {
                    isSupervised = isHoleActivelySupervised(st, hole.id);
                    const roll = Math.random();
                    if (isSupervised) {
                        M = roll < 0.5 ? 0 : 0.5;
                    } else {
                        if (roll < 0.25) M = 0;
                        else if (roll < 0.75) M = 0.5;
                        else M = 1.4;
                    }
                }

                defender.paidCost = 0;
                defender.patchProgress = 0;
                defender.patchDuration = 0;
                defender.state = 'returning';
                defender.targetWallId = null;
                defender.targetHoleId = null;
                rosterDirty = true;

                if (M === 0) {
                    sealHoleCleanly(st, wall, hole, defender.type, isSupervised);
                    return;
                }

                if (M === 0.5) {
                    hole.logicalSizeNorm = Math.max(MIN_HOLE_NORM * 0.8, hole.logicalSizeNorm * 0.5);
                    hole.cost = computeHoleCost(hole.logicalSizeNorm, wallIdx);
                    updateHoleLiveAperture(st, hole);

                    if (isSupervised) {
                        audio.playSupervisedPartial();
                        spawnRingNorm(st, wall.xNorm, hole.yNorm, '#b5ff2b', 40, 0.42);
                        spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#39ff14', 12, 45, 145);
                        spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#fee440', 6, 35, 115);
                        addFloatingTextNorm(st, wall.xNorm, hole.yNorm - 0.03, 'REVIEWED -50%', '#b5ff2b');
                    } else {
                        audio.playAiPartial();
                        spawnRingNorm(st, wall.xNorm, hole.yNorm, '#fee440', 36, 0.4);
                        spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#fee440', 12, 40, 130);
                        addFloatingTextNorm(st, wall.xNorm, hole.yNorm - 0.03, 'AI PARTIAL ×0.5', '#fee440');
                    }
                } else {
                    const maxSafe = getMaxAllowedHoleSizeAt(wall, hole.yNorm, hole.id);
                    hole.logicalSizeNorm = Math.max(
                        hole.logicalSizeNorm,
                        Math.min(maxSafe, hole.logicalSizeNorm * 1.4)
                    );
                    hole.cost = computeHoleCost(hole.logicalSizeNorm, wallIdx);
                    hole.spawnFlash = 0.9;
                    st.aiRegressions += 1;
                    updateHoleLiveAperture(st, hole);

                    audio.playAiRegression();
                    st.screenShake = Math.max(st.screenShake, 5);
                    spawnRingNorm(st, wall.xNorm, hole.yNorm, '#ff1e56', 52, 0.55);
                    spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#ff1e56', 22, 55, 190);
                    addFloatingTextNorm(st, wall.xNorm, hole.yNorm - 0.035, 'AI REGRESSION ×1.4!', '#ff1e56');
                    triggerAlert('AI DEFENDER HALLUCINATED A +40% REGRESSION!', 'magenta');
                }
            }
