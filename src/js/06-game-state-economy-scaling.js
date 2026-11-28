            /* =========================================================================
             * 5. GAME STATE, ECONOMY SCALING, SYNERGY & INVARIANT HELPERS
             * ========================================================================= */
            let selectedDiffKey = 'medium';
            let dispatchMode = 'human_first';
            let recallMode = false;
            let gameMode = 'menu';

            let state = null;
            let alertTimer = 0;
            let hudSyncAccum = 0;
            let rosterSyncAccum = 0;
            let rosterDirty = true;

            const pointer = {
                px: -999,
                py: -999,
                yNorm: 0.5, // Vertical aim coordinate for Arkanoid paddle (0..1)
                active: false,
                hovered: null,
                hoveredDefender: null
            };

            function clearPointerHover() {
                pointer.active = false;
                pointer.hovered = null;
                pointer.hoveredDefender = null;
                canvas.classList.toggle('recall-cursor', recallMode && gameMode === 'playing');
            }

            // Touch Long-Press State (380ms hold -> Secondary Action, canceled on >12px move)
            const touchPress = {
                active: false,
                pointerId: null,
                startX: 0,
                startY: 0,
                moved: false,
                fired: false,
                timer: null,
                lastLongPressMs: 0
            };

            function createFreshState(diffKey) {
                const cfg = DIFFICULTIES[diffKey] || DIFFICULTIES.medium;
                const st = {
                    cfg,
                    nextId: 1,
                    queueSeq: 1,
                    assignedSeq: 1,
                    elapsed: 0,
                    money: STARTING_MONEY,
                    netIncome: cfg.baseIncome,

                    wallsBought: 0,
                    humansBought: 0,
                    aisBought: 0,

                    // Postmortem stats
                    shotsBlocked: 0,
                    manualSaves: 0,
                    humanPatched: 0,
                    aiPatched: 0,
                    humanBurnouts: 0,
                    aiRegressions: 0,
                    shellsCleared: 0,
                    cveWavesSurvived: 0,

                    // Escalation timers
                    fireTimer: 1.6,
                    baseCooldown: INITIAL_COOLDOWN,
                    effectiveCooldown: INITIAL_COOLDOWN,
                    upgradeTimer: cfg.upgradeCadence,
                    holeTimer: cfg.holeCadence,
                    cveTimer: cfg.cveCadence,
                    cveWarnActive: false,
                    cveWarnName: CVE_WAVE_NAMES[0],
                    breachTimer: 0,

                    // Arkanoid Paddle visual feedback
                    paddleFlash: 0,

                    // 2026 ARTEX + REA Attacker
                    attacker: {
                        yNorm: 0.5,
                        pellets: 1,
                        spreadDeg: INITIAL_SPREAD_DEG,
                        maxTargets: 1,
                        lockedHoleIds: [],
                        status: 'SCANNING',
                        scanPhase: 0,
                        scanAngleRad: 0,
                        reaCharge: 0,
                        recoil: 0,
                        muzzleFlash: 0
                    },

                    walls: [],
                    defenders: [],
                    balls: [],
                    particles: [],
                    rings: [],
                    floatingTexts: [],
                    reaBeams: [],
                    reaGlitchFlash: 0,
                    screenShake: 0
                };

                addWall(st, false);
                addWall(st, false);
                addDefender(st, 'human');

                return st;
            }

            /**
             * Computes live economic telemetry figures (used by both update() and syncHUD()).
             */
            function computeEconomicBreakdown(st) {
                let unpatchedHoles = 0;
                for (const w of st.walls) {
                    for (const h of w.holes) {
                        if (getHolePatchingDefenders(st, h.id).length === 0) unpatchedHoles += 1;
                    }
                }
                const extraWalls = Math.max(0, st.walls.length - 2);
                const baseIncome = st.cfg.baseIncome;
                const upkeep = extraWalls * WALL_UPKEEP_PER_EXTRA;
                const holeDrain = unpatchedHoles * HOLE_DRAIN_PER_OPEN;
                const rawNet = baseIncome - upkeep - holeDrain;
                const floorClamped = rawNet < MIN_NET_INCOME;
                const netIncome = Math.max(MIN_NET_INCOME, rawNet);

                return {
                    baseIncome,
                    extraWalls,
                    upkeep,
                    unpatchedHoles,
                    holeDrain,
                    rawNet,
                    floorClamped,
                    netIncome
                };
            }

            /**
             * Returns all defenders currently assigned to `holeId` ('moving' or 'patching'),
             * sorted deterministically (Human first, then ascending defender ID) for stable fan-out.
             */
            function getHoleDefenders(st, holeId) {
                return st.defenders
                    .filter(
                        (d) => d.targetHoleId === holeId && (d.state === 'moving' || d.state === 'patching')
                    )
                    .sort((a, b) => (a.type === b.type ? a.id - b.id : a.type === 'human' ? -1 : 1));
            }

            /**
             * Returns all defenders actively welding ('patching') `holeId`.
             */
            function getHolePatchingDefenders(st, holeId) {
                return st.defenders.filter(
                    (d) => d.targetHoleId === holeId && d.state === 'patching'
                );
            }

            /**
             * Checks whether a Human Engineer is actively welding (`state === 'patching'`) on `holeId`.
             * En route (`'moving'`) or queued does NOT count toward supervision synergy.
             */
            function isHoleActivelySupervised(st, holeId) {
                return st.defenders.some(
                    (d) => d.targetHoleId === holeId && d.type === 'human' && d.state === 'patching'
                );
            }

            /**
             * Checks whether both a Human AND at least one AI Bot are simultaneously `'patching'` `holeId`.
             */
            function isHoleInActiveSynergy(st, holeId) {
                let hasHumanPatching = false;
                let hasAiPatching = false;
                for (const d of st.defenders) {
                    if (d.targetHoleId !== holeId || d.state !== 'patching') continue;
                    if (d.type === 'human') hasHumanPatching = true;
                    else if (d.type === 'ai') hasAiPatching = true;
                    if (hasHumanPatching && hasAiPatching) return true;
                }
                return false;
            }

            /**
             * Checks whether `hole` already has a Human assigned ('moving'/'patching') or a queued
             * `'human'` ticket (optionally excluding `excludeTicketId` when evaluating ticket claim).
             */
            function holeHasHumanAssignedOrQueued(st, hole, excludeTicketId = null) {
                const hasActiveHuman = st.defenders.some(
                    (d) =>
                        d.targetHoleId === hole.id &&
                        (d.state === 'moving' || d.state === 'patching') &&
                        d.type === 'human'
                );
                if (hasActiveHuman) return true;
                return hole.queueTickets.some(
                    (t) => t.id !== excludeTicketId && t.desiredType === 'human'
                );
            }

            /**
             * Computes deterministic vertical fan-out Y coordinate around `hole.yNorm` so multiple
             * co-working defenders' sprites, health bars, and weld beams never overlap.
             */
            function getDefenderHoleTargetYNorm(st, defender, hole) {
                const workers = getHoleDefenders(st, hole.id);
                const count = workers.length;
                if (count <= 1) return hole.yNorm;

                const idx = workers.findIndex((w) => w.id === defender.id);
                const slotIdx = idx >= 0 ? idx : count - 1;
                const offsetNorm = (slotIdx - (count - 1) * 0.5) * WORKER_FAN_SPACING_NORM;
                const minClamp = ARENA_EDGE_MARGIN_NORM + 0.02;
                const maxClamp = 1 - ARENA_EDGE_MARGIN_NORM - 0.02;
                return Math.max(minClamp, Math.min(maxClamp, hole.yNorm + offsetNorm));
            }

            /**
             * Computes live collision & rendered aperture (`hole.currentSizeNorm`) from `hole.logicalSizeNorm`
             * multiplied by the live shrinkage factors of all actively `'patching'` welders on that hole.
             * Snaps cleanly back to `hole.logicalSizeNorm` whenever zero units are actively welding.
             */
            function updateHoleLiveAperture(st, hole) {
                const welders = getHolePatchingDefenders(st, hole.id);
                if (welders.length === 0) {
                    hole.currentSizeNorm = hole.logicalSizeNorm;
                    return;
                }

                let aperture = hole.logicalSizeNorm;
                let hasHuman = false;
                let hasAi = false;

                for (const w of welders) {
                    if (w.type === 'human') {
                        hasHuman = true;
                        aperture *= Math.max(0, 1 - w.patchProgress);
                    } else {
                        hasAi = true;
                        aperture *= Math.max(0, 1 - w.patchProgress * 0.5);
                    }
                }

                if (hasAi && !hasHuman) {
                    const jitter = Math.sin(st.elapsed * 28 + hole.id) * 0.004;
                    aperture += jitter;
                } else if (hasAi && hasHuman) {
                    const jitter = Math.sin(st.elapsed * 20 + hole.id) * 0.0015;
                    aperture += jitter;
                }

                if (!hasHuman && hasAi) {
                    aperture = Math.max(0.018, aperture);
                } else {
                    aperture = Math.max(0, aperture);
                }

                hole.currentSizeNorm = Math.min(MAX_HOLE_NORM, aperture);
            }

            function getWallFactor(wallIndex) {
                return Math.pow(WALL_PATCH_MULT, wallIndex);
            }

            function getNextWallPrice(st) {
                return Math.round(FIRST_WALL_COST * Math.pow(WALL_PRICE_SCALE, st.wallsBought));
            }

            function getNextHumanPrice(st) {
                return Math.round(FIRST_HUMAN_COST * Math.pow(HUMAN_PRICE_SCALE, st.humansBought));
            }

            function getNextAiPrice(st) {
                return Math.round(FIRST_AI_COST * Math.pow(AI_PRICE_SCALE, st.aisBought));
            }

            /**
             * Human baseline breach repair cost (`1.0x`).
             */
            function computeHoleCost(sizeNorm, wallIndex) {
                return Math.max(5, Math.round(sizeNorm * 235 * getWallFactor(wallIndex)));
            }

            /**
             * AI Bot breach repair cost (`0.15x` of Human baseline, minimum $1).
             */
            function computeAiHoleCost(humanCost) {
                return Math.max(1, Math.round(humanCost * AI_FIX_COST_MULT));
            }

            /**
             * Computes scaled weld duration proportional to canonical `hole.logicalSizeNorm`
             * around the 3.0s Human / 1.5s AI baseline.
             */
            function computeScaledWeldDuration(logicalSizeNorm, unitType) {
                const rawMult = logicalSizeNorm / HUMAN_ATTRITION_CONFIG.baseHoleSizeNorm;
                const clampedMult = Math.max(
                    HUMAN_ATTRITION_CONFIG.minDurationMult,
                    Math.min(HUMAN_ATTRITION_CONFIG.maxDurationMult, rawMult)
                );
                const baseTime = unitType === 'ai' ? AI_BASE_PATCH_TIME : HUMAN_BASE_PATCH_TIME;
                return baseTime * clampedMult;
            }

            /**
             * Computes Human weld health drain rate (HP/sec) = (1/3 * recoverRate) * difficultyScale.
             */
            function getHumanWeldDrainRate(st) {
                return (
                    HUMAN_ATTRITION_CONFIG.recoverRatePerSec *
                    HUMAN_ATTRITION_CONFIG.weldDrainToRecoverRatio *
                    st.cfg.weldDrainScale
                );
            }

            /**
             * Finds the healthiest currently non-deployed (`idle`) Human Defender to power
             * the Arkanoid manual intercept paddle. Returns `null` if no Human is idle/usable.
             */
            function getPaddleChampionHuman(st) {
                let best = null;
                for (const d of st.defenders) {
                    if (d.type !== 'human' || d.state !== 'idle') continue;
                    if (d.hp < HUMAN_ATTRITION_CONFIG.minPaddleUsableHp) continue;
                    if (!best || d.hp > best.hp) {
                        best = d;
                    }
                }
                return best;
            }

            /**
             * Computes current Arkanoid paddle geometry (`active`, `champion`, `yNorm`, `heightNorm`).
             */
            function getPaddleState(st) {
                const champion = getPaddleChampionHuman(st);
                if (!champion) {
                    return {
                        active: false,
                        champion: null,
                        yNorm: Math.max(0.12, Math.min(0.88, pointer.yNorm)),
                        heightNorm: 0
                    };
                }
                const hpFrac = Math.max(0, Math.min(1, champion.hp / HUMAN_ATTRITION_CONFIG.maxHp));
                const heightNorm = Math.max(0.022, HUMAN_ATTRITION_CONFIG.paddleMaxHeightNorm * hpFrac);
                const halfH = heightNorm * 0.5;
                const clampedY = Math.max(
                    ARENA_EDGE_MARGIN_NORM + halfH,
                    Math.min(1 - ARENA_EDGE_MARGIN_NORM - halfH, pointer.yNorm)
                );
                return {
                    active: true,
                    champion,
                    yNorm: clampedY,
                    heightNorm
                };
            }

            function recomputeWallTargets(st, snapImmediately = false) {
                const n = st.walls.length;
                for (let i = 0; i < n; i++) {
                    const w = st.walls[i];
                    w.index = i;
                    w.costFactor = getWallFactor(i);

                    let targetX;
                    if (n === 1) {
                        targetX = 0.49;
                    } else if (n === 2) {
                        targetX = i === 0 ? 0.33 : 0.65;
                    } else {
                        targetX = WALL_MIN_X_NORM + ((WALL_MAX_X_NORM - WALL_MIN_X_NORM) * i) / (n - 1);
                    }

                    w.targetXNorm = targetX;
                    if (snapImmediately) {
                        w.xNorm = targetX;
                        w.prevXNorm = targetX;
                    }

                    for (const h of w.holes) {
                        h.cost = computeHoleCost(h.logicalSizeNorm, i);
                    }
                }
            }

            function recomputeDefenderHomeSlots(st) {
                const n = st.defenders.length;
                for (let i = 0; i < n; i++) {
                    const d = st.defenders[i];
                    d.slotIndex = i;
                    d.homeYNorm = n === 1 ? 0.5 : 0.14 + (0.72 * i) / (n - 1);
                }
            }

            /**
             * Neighbor-gap clamping using canonical `other.logicalSizeNorm` so temporary live
             * weld aperture shrinkage on neighboring holes never causes overlap on regression/burnout.
             */
            function getMaxAllowedHoleSizeAt(wall, yNorm, excludeHoleId = null) {
                const topRoom = yNorm - ARENA_EDGE_MARGIN_NORM;
                const botRoom = (1 - ARENA_EDGE_MARGIN_NORM) - yNorm;
                let maxHalf = Math.min(topRoom, botRoom);

                for (const other of wall.holes) {
                    if (other.id === excludeHoleId) continue;
                    const dist = Math.abs(yNorm - other.yNorm);
                    const availHalf = dist - other.logicalSizeNorm * 0.5 - HOLE_NEIGHBOR_GAP_NORM;
                    if (availHalf < maxHalf) {
                        maxHalf = availHalf;
                    }
                }
                return Math.min(MAX_HOLE_NORM, Math.max(0, maxHalf * 2));
            }

            function spawnOrWidenHoleOnWall(st, wall, opts = {}) {
                const desiredSize = opts.sizeNorm || (SPAWN_MIN_HOLE_NORM + Math.random() * (SPAWN_MAX_HOLE_NORM - SPAWN_MIN_HOLE_NORM));
                const wallIdx = st.walls.indexOf(wall);

                const tryAtY = (candY) => {
                    const clampedY = Math.max(
                        ARENA_EDGE_MARGIN_NORM + MIN_HOLE_NORM * 0.5,
                        Math.min(1 - ARENA_EDGE_MARGIN_NORM - MIN_HOLE_NORM * 0.5, candY)
                    );
                    const maxFit = getMaxAllowedHoleSizeAt(wall, clampedY, null);
                    if (maxFit < MIN_HOLE_NORM) return null;

                    const actualSize = Math.min(desiredSize, maxFit);
                    const hole = {
                        id: st.nextId++,
                        wallId: wall.id,
                        yNorm: clampedY,
                        logicalSizeNorm: actualSize,
                        currentSizeNorm: actualSize,
                        cost: computeHoleCost(actualSize, wallIdx),
                        queueTickets: [],
                        breachHits: 0,
                        foothold: null,
                        spawnFlash: 1.0
                    };
                    wall.holes.push(hole);
                    return { hole, wasWidened: false };
                };

                if (typeof opts.targetYNorm === 'number') {
                    const aligned = wall.holes.find(
                        (h) => Math.abs(h.yNorm - opts.targetYNorm) <= h.logicalSizeNorm * 0.5 + HOLE_NEIGHBOR_GAP_NORM + 0.025
                    );
                    if (aligned && getHolePatchingDefenders(st, aligned.id).length === 0) {
                        const cap = getMaxAllowedHoleSizeAt(wall, aligned.yNorm, aligned.id);
                        const grown = Math.min(cap, aligned.logicalSizeNorm + 0.045);
                        if (grown > aligned.logicalSizeNorm) {
                            aligned.logicalSizeNorm = grown;
                            aligned.currentSizeNorm = grown;
                            aligned.cost = computeHoleCost(aligned.logicalSizeNorm, wallIdx);
                        }
                        aligned.spawnFlash = 1.0;
                        return { hole: aligned, wasWidened: true };
                    }

                    const direct = tryAtY(opts.targetYNorm);
                    if (direct) return direct;
                }

                for (let attempt = 0; attempt < 32; attempt++) {
                    const minY = ARENA_EDGE_MARGIN_NORM + desiredSize * 0.5;
                    const maxY = 1 - ARENA_EDGE_MARGIN_NORM - desiredSize * 0.5;
                    const candY = minY + Math.random() * Math.max(0.01, maxY - minY);
                    const placed = tryAtY(candY);
                    if (placed) return placed;
                }

                const unpatched = wall.holes
                    .filter((h) => getHolePatchingDefenders(st, h.id).length === 0)
                    .sort((a, b) => a.logicalSizeNorm - b.logicalSizeNorm);

                for (const h of unpatched) {
                    const cap = getMaxAllowedHoleSizeAt(wall, h.yNorm, h.id);
                    if (cap > h.logicalSizeNorm + 0.004) {
                        h.logicalSizeNorm = Math.min(cap, h.logicalSizeNorm + 0.035);
                        h.currentSizeNorm = h.logicalSizeNorm;
                        h.cost = computeHoleCost(h.logicalSizeNorm, wallIdx);
                        h.spawnFlash = 1.0;
                        return { hole: h, wasWidened: true };
                    }
                }

                return null;
            }

            /**
             * Adds a new firewall layer. When `isPurchased === true`, spawns the new wall
             * directly at its `targetXNorm` with deploy glow (`flash = 1.0`) and marks any
             * mid-flight ball that already breached `prevInnerWall` (or is already past
             * `wall.targetXNorm`) as having passed the new wall so panic-buying cannot
             * retroactively block Core-bound shots.
             */
            function addWall(st, isPurchased = true) {
                const prevInnerWall = st.walls.length > 0 ? st.walls[st.walls.length - 1] : null;
                const wall = {
                    id: st.nextId++,
                    index: st.walls.length,
                    xNorm: 0.5,
                    prevXNorm: 0.5,
                    targetXNorm: 0.5,
                    costFactor: getWallFactor(st.walls.length),
                    holes: [],
                    flash: isPurchased ? 1.0 : 0
                };
                st.walls.push(wall);
                recomputeWallTargets(st, !isPurchased);

                if (isPurchased) {
                    // Snap purchased wall directly to its final target X (outer walls slide smoothly)
                    wall.xNorm = wall.targetXNorm;
                    wall.prevXNorm = wall.targetXNorm;
                    wall.flash = 1.0;

                    // Prevent newly bought wall from retroactively blocking already-breached Core-bound balls
                    for (const b of st.balls) {
                        if ((prevInnerWall && b.passedWallIds.has(prevInnerWall.id)) || b.xNorm >= wall.targetXNorm) {
                            b.passedWallIds.add(wall.id);
                        }
                    }
                }

                const holeCount = Math.random() < 0.5 ? 2 : 3;
                for (let i = 0; i < holeCount; i++) {
                    spawnOrWidenHoleOnWall(st, wall);
                }
                return wall;
            }

            function addDefender(st, type) {
                const humanCount = st.defenders.filter((d) => d.type === 'human').length;
                const aiCount = st.defenders.filter((d) => d.type === 'ai').length;
                const label = type === 'human' ? `H-${humanCount + 1}` : `AI-${aiCount + 1}`;

                const def = {
                    id: st.nextId++,
                    type, // 'human' | 'ai'
                    label,
                    slotIndex: st.defenders.length,
                    xNorm: HOME_BASE_X_NORM,
                    yNorm: 0.5,
                    homeYNorm: 0.5,
                    // States: 'idle' | 'moving' | 'patching' | 'returning' | 'returning_burnout' | 'burned_out'
                    state: 'idle',
                    hp: HUMAN_ATTRITION_CONFIG.maxHp,
                    maxHp: HUMAN_ATTRITION_CONFIG.maxHp,
                    patchProgress: 0,
                    patchDuration: 0,
                    paidCost: 0,
                    assignedOrder: 0,
                    weldSfxTimer: 0,
                    targetWallId: null,
                    targetHoleId: null,
                    bobPhase: Math.random() * Math.PI * 2,
                    trail: []
                };
                st.defenders.push(def);
                recomputeDefenderHomeSlots(st);
                def.yNorm = def.homeYNorm;
                rosterDirty = true;
                return def;
            }
