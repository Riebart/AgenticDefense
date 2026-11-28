            /* =========================================================================
             * 8. 2026 ARTEX + REA ATTACKER LOGIC
             * ========================================================================= */
            function getLockedWall1Holes(st) {
                const w1 = st.walls[0];
                if (!w1) {
                    st.attacker.lockedHoleIds = [];
                    return [];
                }
                const validHoles = [];
                const validIds = [];
                for (const id of st.attacker.lockedHoleIds) {
                    const found = w1.holes.find((h) => h.id === id);
                    if (found) {
                        validHoles.push(found);
                        validIds.push(id);
                    }
                }
                st.attacker.lockedHoleIds = validIds;
                return validHoles;
            }

            function registerWall1Lock(st, hole) {
                const att = st.attacker;
                if (att.lockedHoleIds.includes(hole.id)) return;
                if (att.lockedHoleIds.length >= att.maxTargets) {
                    att.lockedHoleIds.shift();
                }
                att.lockedHoleIds.push(hole.id);
                audio.playLockOn();
                spawnRingNorm(st, st.walls[0].xNorm, hole.yNorm, '#ff1e56', 44, 0.45);
                addFloatingTextNorm(st, st.walls[0].xNorm, hole.yNorm - 0.04, 'LOCKED ON (1/3)', '#ff1e56');
                triggerAlert(
                    att.lockedHoleIds.length > 1
                        ? `ARTEX SWARM: ${att.lockedHoleIds.length} CONCURRENT LOCKS!`
                        : 'ARTEX LOCK-ON ACQUIRED — 1/3 SPREAD BURST!',
                    'magenta'
                );
            }

            function spawnBallWithAngle(st, xNorm, yNorm, angleRad, speedPx, passedIds = [], isFoothold = false) {
                const r = getArenaRect();
                const set = new Set(passedIds);
                st.balls.push({
                    id: st.nextId++,
                    xNorm,
                    yNorm,
                    prevXNorm: xNorm,
                    prevYNorm: yNorm,
                    vxNorm: (Math.cos(angleRad) * speedPx) / Math.max(1, r.width),
                    vyNorm: (Math.sin(angleRad) * speedPx) / Math.max(1, r.height),
                    speedPx,
                    passedWallIds: set,
                    passedPaddle: false,
                    isFoothold,
                    trail: []
                });
            }

            function fireAttackerVolley(st) {
                const att = st.attacker;
                const w1 = st.walls[0];
                const locked = getLockedWall1Holes(st);
                const r = getArenaRect();
                const speedPx = Math.max(310, Math.min(490, r.width * 0.36));

                const muzzleXNorm = ATTACKER_X_NORM + 0.02;
                const muzzlePxX = normToPxX(muzzleXNorm);
                const muzzlePxY = normToPxY(att.yNorm);

                const isLocked = locked.length > 0 && w1;
                const spreadDeg = isLocked ? att.spreadDeg / 3 : att.spreadDeg;
                const spreadRad = (spreadDeg * Math.PI) / 180;

                for (let i = 0; i < att.pellets; i++) {
                    let baseAngle = att.scanAngleRad;
                    if (isLocked) {
                        const targetHole = locked[i % locked.length];
                        const tx = normToPxX(w1.xNorm);
                        const ty = normToPxY(targetHole.yNorm);
                        baseAngle = Math.atan2(ty - muzzlePxY, Math.max(24, tx - muzzlePxX));
                    }
                    const finalAngle = baseAngle + (Math.random() - 0.5) * spreadRad;
                    spawnBallWithAngle(st, muzzleXNorm, att.yNorm, finalAngle, speedPx, [], false);
                }

                att.recoil = 1.0;
                att.muzzleFlash = 1.0;
                audio.playShotgun(att.pellets, isLocked);
                spawnParticlesNorm(st, muzzleXNorm, att.yNorm, isLocked ? '#ff477e' : '#ff1e56', 8, 50, 150);
            }

            function chooseBestHoleOnWall(wall, fromPxX, fromPxY) {
                if (!wall || wall.holes.length === 0) return null;
                const r = getArenaRect();
                const wx = normToPxX(wall.xNorm);
                let best = null;
                let bestScore = -Infinity;

                for (const h of wall.holes) {
                    const hy = normToPxY(h.yNorm);
                    const dist = Math.hypot(wx - fromPxX, hy - fromPxY);
                    const holePx = h.currentSizeNorm * r.height;
                    const score = (holePx * 2.35) / (dist + 75);
                    if (score > bestScore) {
                        bestScore = score;
                        best = h;
                    }
                }
                return best;
            }

            function fireFootholdProbe(st, wall, wallIdx, hole) {
                const nextWall = st.walls[wallIdx + 1];
                if (!nextWall) return;

                const r = getArenaRect();
                const startXNorm = wall.xNorm + 0.008;
                const sx = normToPxX(startXNorm);
                const sy = normToPxY(hole.yNorm);
                const nx = normToPxX(nextWall.xNorm);
                const dx = Math.max(24, nx - sx);

                const bestHole = chooseBestHoleOnWall(nextWall, sx, sy);
                let baseAngle = 0;

                if (bestHole) {
                    baseAngle = Math.atan2(normToPxY(bestHole.yNorm) - sy, dx);
                } else {
                    const topAng = Math.atan2(normToPxY(0.08) - sy, dx);
                    const botAng = Math.atan2(normToPxY(0.92) - sy, dx);
                    const frac = (Math.sin(hole.foothold.sweepPhase) + 1) * 0.5;
                    baseAngle = topAng + frac * (botAng - topAng);
                }

                const coneRad = (Math.max(9, st.attacker.spreadDeg * 0.35) * Math.PI) / 180;
                const angle = baseAngle + (Math.random() - 0.5) * coneRad;
                const speedPx = Math.max(285, Math.min(440, r.width * 0.32));

                const passedIds = st.walls.slice(0, wallIdx + 1).map((w) => w.id);
                spawnBallWithAngle(st, startXNorm, hole.yNorm, angle, speedPx, passedIds, true);

                audio.playPassThrough();
                spawnRingNorm(st, startXNorm, hole.yNorm, '#ff6b00', 18, 0.22);
            }

            function redirectBallAfterBreach(st, ball, breachedWallIdx) {
                const nextWall = st.walls[breachedWallIdx + 1];
                const r = getArenaRect();
                const bx = normToPxX(ball.xNorm);
                const by = normToPxY(ball.yNorm);

                if (nextWall) {
                    tutorialNote('projectile-routing');
                    const bestHole = chooseBestHoleOnWall(nextWall, bx, by);
                    let baseAngle = 0;
                    if (bestHole) {
                        const nx = normToPxX(nextWall.xNorm);
                        const ny = normToPxY(bestHole.yNorm);
                        baseAngle = Math.atan2(ny - by, Math.max(20, nx - bx));
                    }
                    const spreadRad = (st.attacker.spreadDeg * Math.PI) / 180;
                    const maxClamp = Math.PI * 0.43;
                    const finalAngle = Math.max(
                        -maxClamp,
                        Math.min(maxClamp, baseAngle + (Math.random() - 0.5) * spreadRad)
                    );
                    ball.vxNorm = (Math.cos(finalAngle) * ball.speedPx) / Math.max(1, r.width);
                    ball.vyNorm = (Math.sin(finalAngle) * ball.speedPx) / Math.max(1, r.height);
                } else {
                    tutorialNote('core-homing');
                    const corePxX = normToPxX(CORE_X_NORM);
                    const jitterY = (Math.random() - 0.5) * 0.22;
                    const targetYNorm = Math.max(0.10, Math.min(0.90, ball.yNorm * 0.78 + 0.5 * 0.22 + jitterY));
                    const coreTargetY = normToPxY(targetYNorm);
                    const coreAngle = Math.atan2(coreTargetY - by, Math.max(18, corePxX - bx));
                    const boostSpeed = ball.speedPx * 1.12;
                    ball.vxNorm = (Math.cos(coreAngle) * boostSpeed) / Math.max(1, r.width);
                    ball.vyNorm = (Math.sin(coreAngle) * boostSpeed) / Math.max(1, r.height);
                }
            }

            function applyAttackerUpgrade(st) {
                const att = st.attacker;
                const choices = ['pellet'];
                if (att.spreadDeg > MIN_SPREAD_DEG + 0.5) choices.push('precision');
                if (att.maxTargets < MAX_CONCURRENT_TARGETS && att.pellets >= att.maxTargets + 1) {
                    choices.push('swarm');
                }

                const pick = choices[Math.floor(Math.random() * choices.length)];
                if (pick === 'precision') {
                    const prev = Math.round(att.spreadDeg);
                    att.spreadDeg = Math.max(MIN_SPREAD_DEG, att.spreadDeg * 0.82);
                    triggerAlert(
                        `ARTEX UPGRADE: PRECISION TIGHTENED (${prev}° → ${Math.round(att.spreadDeg)}°)`,
                        'magenta'
                    );
                } else if (pick === 'swarm') {
                    att.maxTargets += 1;
                    triggerAlert(
                        `ARTEX UPGRADE: MULTI-AGENT SWARM (${att.maxTargets} CONCURRENT LOCKS)`,
                        'violet'
                    );
                } else {
                    att.pellets += 1;
                    triggerAlert(
                        `ARTEX UPGRADE: +1 SHOTGUN PELLET (${att.pellets} PER VOLLEY)`,
                        'magenta'
                    );
                }

                audio.playUpgrade();
                st.screenShake = Math.max(st.screenShake, 6);
                spawnRingNorm(st, ATTACKER_X_NORM, att.yNorm, '#ff1e56', 62, 0.55);
            }

            function triggerReaExploitPort(st) {
                st.attacker.reaCharge = 0;
                st.reaGlitchFlash = 0.55;
                st.screenShake = Math.max(st.screenShake, 7);
                audio.playReaPort();

                let srcWall = null;
                let srcHole = null;
                let dstWall = null;

                for (let i = 0; i < st.walls.length - 1; i++) {
                    const w = st.walls[i];
                    const nextW = st.walls[i + 1];
                    for (const h of w.holes) {
                        const aligned = nextW.holes.some((nh) => Math.abs(nh.yNorm - h.yNorm) < 0.055);
                        if (!aligned) {
                            srcWall = w;
                            srcHole = h;
                            dstWall = nextW;
                            break;
                        }
                    }
                    if (dstWall) break;
                }

                if (!dstWall && st.walls.length >= 2) {
                    for (let i = 0; i < st.walls.length - 1; i++) {
                        if (st.walls[i].holes.length > 0) {
                            srcWall = st.walls[i];
                            srcHole = srcWall.holes[Math.floor(Math.random() * srcWall.holes.length)];
                            dstWall = st.walls[i + 1];
                            break;
                        }
                    }
                }

                if (srcWall && srcHole && dstWall) {
                    const res = spawnOrWidenHoleOnWall(st, dstWall, {
                        targetYNorm: srcHole.yNorm,
                        sizeNorm: 0.088 + Math.random() * 0.032
                    });
                    if (res) {
                        dstWall.flash = 1.0;
                        st.reaBeams.push({
                            x1Norm: srcWall.xNorm,
                            y1Norm: srcHole.yNorm,
                            x2Norm: dstWall.xNorm,
                            y2Norm: res.hole.yNorm,
                            life: 1.0
                        });
                        spawnRingNorm(st, dstWall.xNorm, res.hole.yNorm, '#c77dff', 58, 0.6);
                        spawnParticlesNorm(st, dstWall.xNorm, res.hole.yNorm, '#c77dff', 22, 60, 200);
                        addFloatingTextNorm(
                            st,
                            dstWall.xNorm,
                            res.hole.yNorm - 0.035,
                            res.wasWidened ? 'REA WIDENED!' : 'REA PORTED!',
                            '#e5c2ff'
                        );
                        tutorialNote('rea-porting');
                        triggerAlert(
                            res.wasWidened
                                ? `REA: ALIGNED BREACH WIDENED ON WALL ${dstWall.index + 1}!`
                                : `REA: EXPLOIT PORTED TO WALL ${dstWall.index + 1}!`,
                            'violet'
                        );
                        return;
                    }
                }

                if (st.walls[0]) {
                    const res = spawnOrWidenHoleOnWall(st, st.walls[0], { sizeNorm: 0.095 });
                    if (res) {
                        st.walls[0].flash = 1.0;
                        spawnRingNorm(st, st.walls[0].xNorm, res.hole.yNorm, '#c77dff', 54, 0.55);
                        addFloatingTextNorm(st, st.walls[0].xNorm, res.hole.yNorm - 0.035, 'REA BREACH!', '#e5c2ff');
                        tutorialNote('rea-porting');
                        triggerAlert('REA: NEW ZERO-CLICK VECTOR FOUND ON WALL 1!', 'violet');
                    }
                }
            }

            function triggerCveWave(st) {
                st.cveWavesSurvived += 1;
                st.cveWarnActive = false;
                cveBanner.style.display = 'none';
                st.screenShake = Math.max(st.screenShake, 9);
                audio.playCveAlarm();

                for (const wall of st.walls) {
                    const res = spawnOrWidenHoleOnWall(st, wall, {
                        sizeNorm: 0.068 + Math.random() * 0.025
                    });
                    if (res) {
                        wall.flash = 1.0;
                        spawnRingNorm(st, wall.xNorm, res.hole.yNorm, '#ff1e56', 44, 0.48);
                        spawnParticlesNorm(st, wall.xNorm, res.hole.yNorm, '#ff1e56', 14, 45, 165);
                    }
                }

                triggerAlert(`${st.cveWarnName} — ALL ${st.walls.length} WALLS STRUCK!`, 'magenta');
            }
