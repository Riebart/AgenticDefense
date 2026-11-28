            /* =========================================================================
             * 10. MAIN SIMULATION UPDATE
             * ========================================================================= */
            function update(rawDt) {
                const dt = Math.min(rawDt, 0.05);

                if (alertTimer > 0) {
                    alertTimer -= dt;
                    if (alertTimer <= 0) alertBanner.classList.remove('visible');
                }

                if (!state) return;

                if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - dt * 24);
                if (state.reaGlitchFlash > 0) state.reaGlitchFlash = Math.max(0, state.reaGlitchFlash - dt);
                if (state.paddleFlash > 0) state.paddleFlash = Math.max(0, state.paddleFlash - dt * 4.5);

                updateVisualEffects(state, dt);

                if (gameMode === 'breaching') {
                    state.breachTimer -= dt;
                    if (state.breachTimer <= 0) {
                        finalizeGameOver();
                    }
                    return;
                }

                if (gameMode !== 'playing') return;

                state.elapsed += dt;
                const att = state.attacker;

                // 1. Slide walls smoothly toward target X
                for (const wall of state.walls) {
                    wall.prevXNorm = wall.xNorm;
                    const diff = wall.targetXNorm - wall.xNorm;
                    if (Math.abs(diff) > 0.0002) {
                        const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 2.2);
                        wall.xNorm += step;
                    } else {
                        wall.xNorm = wall.targetXNorm;
                    }
                    if (wall.flash > 0) wall.flash = Math.max(0, wall.flash - dt * 2.0);
                }

                // 2. Economy
                const econ = computeEconomicBreakdown(state);
                state.netIncome = econ.netIncome;
                state.money += state.netIncome * dt;

                // 3. ARTEX Mode
                const wall1 = state.walls[0];
                const lockedHoles = getLockedWall1Holes(state);
                const wall1Sealed = Boolean(wall1 && wall1.holes.length === 0);

                if (wall1Sealed) {
                    att.status = 'OVERDRIVE';
                } else if (lockedHoles.length > 0) {
                    att.status = 'LOCKED';
                } else {
                    att.status = 'SCANNING';
                }

                // 4. Sweeping Radar Aim
                if (wall1) {
                    const ax = normToPxX(ATTACKER_X_NORM + 0.018);
                    const ay = normToPxY(att.yNorm);
                    const wx = normToPxX(wall1.xNorm);
                    const dx = Math.max(28, wx - ax);
                    const topAng = Math.atan2(normToPxY(0.07) - ay, dx);
                    const botAng = Math.atan2(normToPxY(0.93) - ay, dx);

                    att.scanPhase += dt * (wall1Sealed ? 2.5 : 1.15);
                    const frac = (Math.sin(att.scanPhase) + 1) * 0.5;
                    att.scanAngleRad = topAng + frac * (botAng - topAng);
                } else {
                    att.scanAngleRad = 0;
                }

                // 5. Fire Cooldown & Volley
                state.baseCooldown = Math.max(
                    MIN_COOLDOWN,
                    INITIAL_COOLDOWN * Math.pow(1 - state.cfg.cdDecayRate, state.elapsed)
                );
                state.effectiveCooldown = att.status === 'LOCKED'
                    ? Math.max(0.20, state.baseCooldown / BURST_RATE_MULT)
                    : state.baseCooldown;

                state.fireTimer -= dt;
                if (state.fireTimer <= 0) {
                    fireAttackerVolley(state);
                    state.fireTimer = state.effectiveCooldown;
                }
                if (att.recoil > 0) att.recoil = Math.max(0, att.recoil - dt * 5.5);
                if (att.muzzleFlash > 0) att.muzzleFlash = Math.max(0, att.muzzleFlash - dt * 8.5);

                // 6. Escalation Timers
                state.upgradeTimer -= dt;
                if (state.upgradeTimer <= 0) {
                    applyAttackerUpgrade(state);
                    state.upgradeTimer = state.cfg.upgradeCadence;
                }

                const fuzzMult = wall1Sealed ? 3.0 : 1.0;
                state.holeTimer -= dt * fuzzMult;
                if (state.holeTimer <= 0) {
                    if (state.walls.length > 0) {
                        const targetWall = wall1Sealed
                            ? state.walls[0]
                            : state.walls[Math.floor(Math.random() * state.walls.length)];
                        const res = spawnOrWidenHoleOnWall(state, targetWall);
                        if (res) {
                            if (!res.wasWidened) tutorialNote('breach-emergence');
                            targetWall.flash = 0.85;
                            audio.playNewHole();
                            const col = wall1Sealed ? '#ff1e56' : '#ffbe0b';
                            spawnRingNorm(state, targetWall.xNorm, res.hole.yNorm, col, 48, 0.5);
                            spawnParticlesNorm(state, targetWall.xNorm, res.hole.yNorm, col, 16, 45, 160);
                            addFloatingTextNorm(
                                state,
                                targetWall.xNorm,
                                res.hole.yNorm - 0.03,
                                wall1Sealed ? 'FUZZED BREACH!' : 'VULNERABILITY!',
                                col
                            );
                            if (wall1Sealed) {
                                triggerAlert('FUZZING OVERDRIVE PUNCHED THROUGH WALL 1!', 'amber');
                            }
                        }
                    }
                    state.holeTimer = state.cfg.holeCadence;
                }

                const reaRate = state.cfg.reaPassiveRate * (wall1Sealed ? 3.0 : 1.0);
                att.reaCharge = Math.min(100, att.reaCharge + reaRate * dt);
                if (att.reaCharge >= 100) {
                    triggerReaExploitPort(state);
                }

                state.cveTimer -= dt;
                if (state.cveTimer <= CVE_WARNING_LEAD && state.cveTimer > 0) {
                    if (!state.cveWarnActive) {
                        state.cveWarnActive = true;
                        state.cveWarnName = CVE_WAVE_NAMES[Math.floor(Math.random() * CVE_WAVE_NAMES.length)];
                        audio.playCveAlarm();
                    }
                    cveBanner.style.display = 'block';
                    cveBanner.textContent = `WARNING: ${state.cveWarnName} IN ${state.cveTimer.toFixed(1)}s`;
                } else if (state.cveTimer <= 0) {
                    triggerCveWave(state);
                    state.cveTimer = state.cfg.cveCadence;
                }

                // 7. Holes: Neighbor-Clamped Passive Growth (ONLY when zero units are patching) & Footholds
                for (let wi = 0; wi < state.walls.length; wi++) {
                    const wall = state.walls[wi];
                    for (const hole of wall.holes) {
                        if (hole.spawnFlash > 0) hole.spawnFlash = Math.max(0, hole.spawnFlash - dt * 1.6);

                        if (getHolePatchingDefenders(state, hole.id).length === 0) {
                            const cap = getMaxAllowedHoleSizeAt(wall, hole.yNorm, hole.id);
                            if (hole.logicalSizeNorm < cap) {
                                hole.logicalSizeNorm = Math.min(
                                    cap,
                                    hole.logicalSizeNorm + state.cfg.holeGrowthNorm * dt
                                );
                                hole.cost = computeHoleCost(hole.logicalSizeNorm, wi);
                            }
                        }

                        if (hole.foothold) {
                            hole.foothold.pulse += dt * 5.2;
                            hole.foothold.sweepPhase += dt * 1.5;
                            if (wi < state.walls.length - 1) {
                                hole.foothold.fireTimer -= dt;
                                if (hole.foothold.fireTimer <= 0) {
                                    fireFootholdProbe(state, wall, wi, hole);
                                    hole.foothold.fireTimer = Math.max(0.85, Math.min(FOOTHOLD_FIRE_INTERVAL, state.effectiveCooldown * 1.7));
                                }
                            }
                        }
                    }
                }

                // 8. Defenders: Recovery at Base, Positional Fan-Out, Independent Per-Unit Welds & Burnout
                const arena = getArenaRect();
                const baseSpeedPx = Math.max(265, arena.width * 0.30);
                const humanDrainPerSec = getHumanWeldDrainRate(state);
                const humanRecoverPerSec = HUMAN_ATTRITION_CONFIG.recoverRatePerSec;

                for (const def of state.defenders) {
                    def.bobPhase += dt * 4.2;
                    const unitSpeedPx = def.type === 'ai' ? baseSpeedPx * 1.22 : baseSpeedPx;

                    if (def.state === 'burned_out') {
                        def.xNorm += (HOME_BASE_X_NORM - def.xNorm) * Math.min(1, dt * 10);
                        def.yNorm += (def.homeYNorm - def.yNorm) * Math.min(1, dt * 10);
                        def.trail.length = 0;

                        def.hp = Math.min(def.maxHp, def.hp + humanRecoverPerSec * dt);
                        if (def.hp >= HUMAN_ATTRITION_CONFIG.burnoutUnlockHp) {
                            def.hp = def.maxHp;
                            def.state = 'idle';
                            rosterDirty = true;
                            audio.playHumanRecovered();
                            addFloatingTextNorm(state, def.xNorm - 0.02, def.yNorm - 0.03, `${def.label} RESTORED`, '#39ff14');
                            tryClaimQueuedJob(state, def);
                        }
                        continue;
                    }

                    if (def.state === 'idle') {
                        def.xNorm += (HOME_BASE_X_NORM - def.xNorm) * Math.min(1, dt * 10);
                        def.yNorm += (def.homeYNorm - def.yNorm) * Math.min(1, dt * 10);
                        def.trail.length = 0;

                        if (def.type === 'human' && def.hp < def.maxHp) {
                            def.hp = Math.min(def.maxHp, def.hp + humanRecoverPerSec * dt);
                        }

                        tryClaimQueuedJob(state, def);
                        continue;
                    }

                    if (def.state === 'returning' || def.state === 'returning_burnout') {
                        const isBurnoutTrip = def.state === 'returning_burnout';
                        const dxPx = (HOME_BASE_X_NORM - def.xNorm) * arena.width;
                        const dyPx = (def.homeYNorm - def.yNorm) * arena.height;
                        const distPx = Math.hypot(dxPx, dyPx);
                        const stepPx = unitSpeedPx * (isBurnoutTrip ? 0.92 : 1.05) * dt;

                        if (distPx <= stepPx + 2) {
                            def.xNorm = HOME_BASE_X_NORM;
                            def.yNorm = def.homeYNorm;
                            def.trail.length = 0;
                            rosterDirty = true;

                            if (isBurnoutTrip) {
                                def.state = 'burned_out';
                            } else {
                                def.state = 'idle';
                                tryClaimQueuedJob(state, def);
                            }
                        } else {
                            def.xNorm += ((dxPx / distPx) * stepPx) / Math.max(1, arena.width);
                            def.yNorm += ((dyPx / distPx) * stepPx) / Math.max(1, arena.height);
                            def.trail.push({ xNorm: def.xNorm, yNorm: def.yNorm });
                            if (def.trail.length > 8) def.trail.shift();
                        }
                        continue;
                    }

                    const wall = state.walls.find((w) => w.id === def.targetWallId);
                    const hole = wall ? wall.holes.find((h) => h.id === def.targetHoleId) : null;

                    if (!wall || !hole) {
                        def.paidCost = 0;
                        def.patchProgress = 0;
                        def.patchDuration = 0;
                        def.state = 'returning';
                        def.targetWallId = null;
                        def.targetHoleId = null;
                        rosterDirty = true;
                        continue;
                    }

                    const targetXNorm = wall.xNorm + 0.02;
                    const targetYNorm = getDefenderHoleTargetYNorm(state, def, hole);

                    if (def.state === 'moving') {
                        const dxPx = (targetXNorm - def.xNorm) * arena.width;
                        const dyPx = (targetYNorm - def.yNorm) * arena.height;
                        const distPx = Math.hypot(dxPx, dyPx);
                        const stepPx = unitSpeedPx * dt;

                        if (distPx <= stepPx + 2) {
                            def.xNorm = targetXNorm;
                            def.yNorm = targetYNorm;
                            def.state = 'patching';
                            def.patchProgress = 0;
                            def.patchDuration = computeScaledWeldDuration(hole.logicalSizeNorm, def.type);
                            def.weldSfxTimer = 0;
                            rosterDirty = true;
                        } else {
                            def.xNorm += ((dxPx / distPx) * stepPx) / Math.max(1, arena.width);
                            def.yNorm += ((dyPx / distPx) * stepPx) / Math.max(1, arena.height);
                            def.trail.push({ xNorm: def.xNorm, yNorm: def.yNorm });
                            if (def.trail.length > 8) def.trail.shift();
                        }
                    } else if (def.state === 'patching') {
                        def.xNorm = targetXNorm;
                        def.yNorm += (targetYNorm - def.yNorm) * Math.min(1, dt * 16);

                        def.weldSfxTimer -= dt;
                        if (def.weldSfxTimer <= 0) {
                            if (def.type === 'human') {
                                audio.playHumanWeldTick(def.patchProgress);
                                def.weldSfxTimer = HUMAN_WELD_SFX_INTERVAL;
                            } else {
                                audio.playAiWeldTick(def.patchProgress);
                                def.weldSfxTimer = AI_WELD_SFX_INTERVAL;
                            }
                        }

                        const weldDuration = Math.max(0.4, def.patchDuration || HUMAN_BASE_PATCH_TIME);

                        if (def.type === 'human') {
                            const hpNeededThisStep = humanDrainPerSec * dt;
                            if (def.hp <= hpNeededThisStep) {
                                const partialDt = def.hp / Math.max(0.001, humanDrainPerSec);
                                def.patchProgress = Math.min(0.98, def.patchProgress + partialDt / weldDuration);
                                triggerMidWeldBurnout(state, def, wall, hole);
                                continue;
                            }
                            def.hp -= hpNeededThisStep;
                        }

                        def.patchProgress = Math.min(1, def.patchProgress + dt / weldDuration);

                        if (Math.random() < 0.36) {
                            const sparkCol = def.type === 'ai' ? '#c77dff' : '#39ff14';
                            spawnParticlesNorm(state, wall.xNorm, def.yNorm, sparkCol, 1, 25, 85);
                        }

                        if (def.patchProgress >= 1) {
                            resolveCompletedWeld(state, def, wall, hole);
                        }
                    }
                }

                // Sync live collision & rendered aperture across all surviving holes
                for (const wall of state.walls) {
                    for (const hole of wall.holes) {
                        updateHoleLiveAperture(state, hole);
                    }
                }

                // 9. Balls: Top/Bottom Rail Ricochets, Swept Wall Collisions, Arkanoid Paddle & Core Breach
                const ballRadiusNormY = getBallRadiusPx() / Math.max(1, arena.height);
                const minY = ballRadiusNormY;
                const maxY = 1 - ballRadiusNormY;

                for (let i = state.balls.length - 1; i >= 0; i--) {
                    const b = state.balls[i];
                    b.prevXNorm = b.xNorm;
                    b.prevYNorm = b.yNorm;
                    b.xNorm += b.vxNorm * dt;
                    b.yNorm += b.vyNorm * dt;

                    // Clean Ceiling & Floor Ricochets off top/bottom neon arena rails
                    if (b.yNorm < minY) {
                        b.yNorm = Math.max(minY, Math.min(maxY, minY + (minY - b.yNorm)));
                        b.vyNorm = Math.abs(b.vyNorm);
                        tutorialNote('projectile-routing');
                        spawnParticlesNorm(state, b.xNorm, minY, '#00bbf9', 3, 28, 95);
                    } else if (b.yNorm > maxY) {
                        b.yNorm = Math.max(minY, Math.min(maxY, maxY - (b.yNorm - maxY)));
                        b.vyNorm = -Math.abs(b.vyNorm);
                        tutorialNote('projectile-routing');
                        spawnParticlesNorm(state, b.xNorm, maxY, '#00bbf9', 3, 28, 95);
                    }

                    b.trail.push({ xNorm: b.xNorm, yNorm: b.yNorm });
                    if (b.trail.length > 8) b.trail.shift();

                    // Horizontal out-of-bounds cleanup only
                    if (b.xNorm < -0.05 || b.xNorm > 1.05) {
                        state.balls.splice(i, 1);
                        continue;
                    }

                    let destroyed = false;
                    for (let wi = 0; wi < state.walls.length; wi++) {
                        const wall = state.walls[wi];
                        if (b.passedWallIds.has(wall.id)) continue;

                        const relPrev = b.prevXNorm - wall.prevXNorm;
                        const relCurr = b.xNorm - wall.xNorm;

                        if (relPrev <= 0 && relCurr >= 0) {
                            const denom = relCurr - relPrev;
                            const frac = denom > 0.000001 ? -relPrev / denom : 0;
                            const crossYNorm = b.prevYNorm + (b.yNorm - b.prevYNorm) * frac;

                            let breachedHole = null;
                            for (const hole of wall.holes) {
                                const half = hole.currentSizeNorm * 0.5;
                                if (half > 0.003 && Math.abs(crossYNorm - hole.yNorm) <= half) {
                                    breachedHole = hole;
                                    break;
                                }
                            }

                            if (breachedHole) {
                                b.passedWallIds.add(wall.id);
                                b.xNorm = wall.xNorm + 0.003;
                                b.yNorm = Math.max(minY, Math.min(maxY, crossYNorm));
                                breachedHole.breachHits += 1;

                                if (wi === 0) {
                                    registerWall1Lock(state, breachedHole);
                                }

                                if (
                                    wi < state.walls.length - 1 &&
                                    !breachedHole.foothold &&
                                    breachedHole.breachHits >= state.cfg.footholdHits
                                ) {
                                    breachedHole.foothold = {
                                        fireTimer: FOOTHOLD_FIRE_INTERVAL * 0.65,
                                        pulse: 0,
                                        sweepPhase: 0
                                    };
                                    audio.playFoothold();
                                    spawnRingNorm(state, wall.xNorm, breachedHole.yNorm, '#ff6b00', 48, 0.5);
                                    spawnParticlesNorm(state, wall.xNorm, breachedHole.yNorm, '#ff6b00', 16, 50, 160);
                                    addFloatingTextNorm(state, wall.xNorm, breachedHole.yNorm - 0.035, 'SHELL STAGED!', '#ff6b00');
                                    triggerAlert(`WEB SHELL FOOTHOLD STAGED ON WALL ${wi + 1}!`, 'amber');
                                }

                                redirectBallAfterBreach(state, b, wi);
                                audio.playPassThrough();
                                spawnRingNorm(state, wall.xNorm, crossYNorm, '#fee440', 24, 0.28);
                                spawnParticlesNorm(state, wall.xNorm, crossYNorm, '#ff1e56', 8, 40, 130);
                                break;
                            } else {
                                state.shotsBlocked += 1;
                                if (!b.isFoothold) {
                                    att.reaCharge = Math.min(100, att.reaCharge + state.cfg.reaBlockBonus);
                                }
                                audio.playBlock();
                                spawnParticlesNorm(state, wall.xNorm, crossYNorm, '#00f5d4', 7, 35, 125);
                                spawnParticlesNorm(state, wall.xNorm, crossYNorm, '#ff1e56', 4, 30, 100);
                                state.balls.splice(i, 1);
                                destroyed = true;
                                break;
                            }
                        }
                    }

                    if (destroyed) continue;

                    // Arkanoid Manual Intercept Paddle Swept Collision Check
                    if (!b.passedPaddle && b.prevXNorm <= PADDLE_X_NORM && b.xNorm >= PADDLE_X_NORM) {
                        b.passedPaddle = true;
                        const pad = getPaddleState(state);
                        if (pad.active && pad.champion) {
                            const denom = b.xNorm - b.prevXNorm;
                            const frac = denom > 0.000001 ? (PADDLE_X_NORM - b.prevXNorm) / denom : 0;
                            const crossYNorm = b.prevYNorm + (b.yNorm - b.prevYNorm) * frac;
                            const halfH = pad.heightNorm * 0.5 + ballRadiusNormY * 0.75;

                            if (Math.abs(crossYNorm - pad.yNorm) <= halfH) {
                                state.shotsBlocked += 1;
                                state.manualSaves += 1;
                                state.paddleFlash = 1.0;
                                state.screenShake = Math.max(state.screenShake, 6);

                                const champ = pad.champion;
                                champ.hp *= HUMAN_ATTRITION_CONFIG.paddleRetainHpFactor;

                                audio.playPaddleIntercept();
                                spawnRingNorm(state, PADDLE_X_NORM, crossYNorm, '#00f5d4', 56, 0.45);
                                spawnParticlesNorm(state, PADDLE_X_NORM, crossYNorm, '#00f5d4', 20, 60, 210);
                                spawnParticlesNorm(state, PADDLE_X_NORM, crossYNorm, '#fee440', 10, 45, 150);

                                if (champ.hp < HUMAN_ATTRITION_CONFIG.minPaddleUsableHp) {
                                    champ.hp = 0;
                                    champ.state = 'burned_out';
                                    state.humanBurnouts += 1;
                                    audio.playHumanBurnout();
                                    addFloatingTextNorm(state, PADDLE_X_NORM - 0.04, crossYNorm - 0.035, `SAVED! ${champ.label} BURNOUT`, '#ffbe0b');
                                    triggerAlert(`CLUTCH MANUAL SAVE — ${champ.label} SHIELD OVERLOADED INTO BURNOUT!`, 'amber');
                                } else {
                                    addFloatingTextNorm(
                                        state,
                                        PADDLE_X_NORM - 0.04,
                                        crossYNorm - 0.035,
                                        `MANUAL SAVE! (${champ.label} -90% HP)`,
                                        '#00f5d4'
                                    );
                                }

                                rosterDirty = true;
                                state.balls.splice(i, 1);
                                continue;
                            }
                        }
                    }

                    // Protected Core Breach Check
                    if (b.xNorm >= CORE_X_NORM - 0.005) {
                        triggerCoreBreach(b);
                        return;
                    }
                }

                // Track hovered hole or hovered 'moving' defender sprite in open space
                if (pointer.active) {
                    pointer.hovered = findHoleAtPointer(state, pointer.px, pointer.py);
                    pointer.hoveredDefender = pointer.hovered
                        ? null
                        : findMovingDefenderAtPointer(state, pointer.px, pointer.py);
                } else {
                    pointer.hovered = null;
                    pointer.hoveredDefender = null;
                }

                canvas.classList.toggle('recall-cursor', recallMode || Boolean(pointer.hoveredDefender));

                rosterSyncAccum += dt;
                if (rosterSyncAccum >= 0.25) {
                    rosterSyncAccum = 0;
                    rosterDirty = true;
                }

                hudSyncAccum += dt;
                if (hudSyncAccum >= 0.08) {
                    hudSyncAccum = 0;
                    syncHUD(false);
                }
            }

            function updateVisualEffects(st, dt) {
                for (let i = st.particles.length - 1; i >= 0; i--) {
                    const p = st.particles[i];
                    p.xNorm += p.vxNorm * dt;
                    p.yNorm += p.vyNorm * dt;
                    p.vxNorm *= 0.93;
                    p.vyNorm *= 0.93;
                    p.life -= dt;
                    if (p.life <= 0) st.particles.splice(i, 1);
                }

                for (let i = st.rings.length - 1; i >= 0; i--) {
                    st.rings[i].life -= dt;
                    if (st.rings[i].life <= 0) st.rings.splice(i, 1);
                }

                for (let i = st.floatingTexts.length - 1; i >= 0; i--) {
                    const ft = st.floatingTexts[i];
                    ft.yNorm -= 0.055 * dt;
                    ft.life -= dt;
                    if (ft.life <= 0) st.floatingTexts.splice(i, 1);
                }

                for (let i = st.reaBeams.length - 1; i >= 0; i--) {
                    st.reaBeams[i].life -= dt * 1.15;
                    if (st.reaBeams[i].life <= 0) st.reaBeams.splice(i, 1);
                }
            }

            function triggerCoreBreach(ball) {
                if (gameMode !== 'playing' || !state) return;
                gameMode = 'breaching';
                clearPointerHover();
                state.breachTimer = 1.15;
                state.screenShake = 18;
                cveBanner.style.display = 'none';
                audio.playCoreBreach();

                spawnRingNorm(state, CORE_X_NORM, ball.yNorm, '#ff1e56', 145, 0.95);
                spawnRingNorm(state, CORE_X_NORM, ball.yNorm, '#fee440', 95, 0.72);
                spawnParticlesNorm(state, CORE_X_NORM, ball.yNorm, '#ff1e56', 55, 80, 340);
                spawnParticlesNorm(state, CORE_X_NORM, ball.yNorm, '#fee440', 32, 60, 250);
                triggerAlert('CRITICAL BREACH — PROTECTED CORE COMPROMISED!', 'magenta');
                syncHUD(true);
            }

            function finalizeGameOver() {
                if (!state) return;
                gameMode = 'gameover';
                clearPointerHover();
                const { isNew, best } = saveBestTime(state.cfg.key, state.elapsed);

                goSubtitle.textContent = `${state.cfg.label} DIFFICULTY — INCIDENT POSTMORTEM`;
                goTime.textContent = formatTime(state.elapsed);
                goBest.textContent = formatTime(best);
                goRecord.style.display = isNew ? 'inline-block' : 'none';
                goBlocked.textContent = state.shotsBlocked.toLocaleString();
                goSaves.textContent = state.manualSaves.toLocaleString();
                goPatched.textContent = `${state.humanPatched} / ${state.aiPatched}`;
                goBurnouts.textContent = String(state.humanBurnouts);
                goRegressions.textContent = String(state.aiRegressions);
                goWaves.textContent = String(state.cveWavesSurvived);
                goPeak.textContent = `${state.attacker.pellets}B | ${Math.round(state.attacker.spreadDeg)}° | ${state.attacker.maxTargets}T`;

                modalGameOver.classList.remove('hidden');
                refreshBestLabels();
                syncHUD(true);
            }
