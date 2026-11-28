            /* =========================================================================
             * 7. MULTI-ACTOR DISPATCHING, MANUAL RECALL & SMART ESCROW QUEUE
             * ========================================================================= */
            function resolveDesiredFilter(isAltClick) {
                if (!isAltClick) {
                    if (dispatchMode === 'human_only') return 'human';
                    if (dispatchMode === 'ai_only') return 'ai';
                    return 'any';
                }
                if (dispatchMode === 'ai_only') return 'human';
                if (dispatchMode === 'human_only' || dispatchMode === 'human_first') return 'ai';
                return 'ai';
            }

            /**
             * Resolves effective desired unit filter for a specific `hole`, enforcing the
             * 1-Human-per-hole concurrency cap and checking owned unit types so `'any'`
             * collapses directly to `'human'` or `'ai'` if only one unit type is owned or eligible.
             */
            function resolveHoleEffectiveFilter(st, hole, isAltClick = false) {
                let desiredType = resolveDesiredFilter(isAltClick);
                const ownsHuman = st.defenders.some((d) => d.type === 'human');
                const ownsAi = st.defenders.some((d) => d.type === 'ai');
                const hasHuman = holeHasHumanAssignedOrQueued(st, hole, null);

                if (hasHuman) {
                    if (desiredType === 'human') {
                        return { blockedReason: 'MAX 1 HUMAN', desiredType: 'human' };
                    }
                    if (desiredType === 'any') {
                        if (!ownsAi) {
                            return { blockedReason: 'MAX 1 HUMAN', desiredType: 'ai' };
                        }
                        desiredType = 'ai';
                    }
                } else if (desiredType === 'any') {
                    if (!ownsHuman && ownsAi) {
                        desiredType = 'ai';
                    } else if (ownsHuman && !ownsAi) {
                        desiredType = 'human';
                    } else if (!ownsHuman && !ownsAi) {
                        return { blockedReason: 'NO UNITS OWNED!', desiredType: 'any' };
                    }
                }

                if (desiredType === 'human' && !ownsHuman) {
                    return { blockedReason: 'NO HUMAN OWNED!', desiredType: 'human' };
                }
                if (desiredType === 'ai' && !ownsAi) {
                    return { blockedReason: 'NO AI BOT OWNED!', desiredType: 'ai' };
                }

                return { blockedReason: null, desiredType };
            }

            /**
             * Selects an idle defender. Burned-out Humans are automatically excluded (`state !== 'idle'`).
             * Among multiple idle Humans (when not in `nearest` mode), prefers healthier engineers first.
             */
            function pickIdleDefender(st, wallXNorm, holeYNorm, filterType, isAltClick = false) {
                const idle = st.defenders.filter(
                    (d) => d.state === 'idle' && (filterType === 'any' || d.type === filterType)
                );
                if (idle.length === 0) return null;

                const r = getArenaRect();
                const distSq = (d) => {
                    const dx = (d.xNorm - wallXNorm) * r.width;
                    const dy = (d.yNorm - holeYNorm) * r.height;
                    return dx * dx + dy * dy;
                };

                const sortHumanSmart = (arr) =>
                    arr.sort((a, b) => {
                        if (Math.abs(b.hp - a.hp) > 8) return b.hp - a.hp;
                        return distSq(a) - distSq(b);
                    });

                if (filterType === 'human') {
                    return dispatchMode === 'nearest'
                        ? idle.sort((a, b) => distSq(a) - distSq(b))[0]
                        : sortHumanSmart(idle)[0];
                }

                if (filterType === 'any' && !isAltClick && dispatchMode === 'human_first') {
                    const humans = idle.filter((d) => d.type === 'human');
                    if (humans.length > 0) {
                        return sortHumanSmart(humans)[0];
                    }
                }
                return idle.sort((a, b) => distSq(a) - distSq(b))[0];
            }

            function previewResponder(st, wallXNorm, hole, filterType) {
                const idle = pickIdleDefender(st, wallXNorm, hole.yNorm, filterType, false);
                if (idle) return { defender: idle, queued: false };

                const hasHumanAlready = holeHasHumanAssignedOrQueued(st, hole, null);
                const matchingBusy = st.defenders.filter((d) => {
                    if (filterType !== 'any' && d.type !== filterType) return false;
                    if (hasHumanAlready && d.type === 'human') return false;
                    return true;
                });
                if (matchingBusy.length === 0) return null;

                const returning = matchingBusy
                    .filter((d) => d.state === 'returning')
                    .sort((a, b) => Math.abs(HOME_BASE_X_NORM - a.xNorm) - Math.abs(HOME_BASE_X_NORM - b.xNorm));
                if (returning.length > 0) return { defender: returning[0], queued: true };

                return { defender: matchingBusy[0], queued: true };
            }

            /**
             * Unified Dispatch, Queue Escrow & Dynamic Price Planner.
             * Used by both `handleArenaClick` and the Canvas UI renderer so displayed hole prices
             * always match the exact unit type & cost that will be dispatched or queued on click.
             */
            function planHoleAction(st, wall, hole, isAltClick = false) {
                const humanCost = computeHoleCost(hole.logicalSizeNorm, wall.index);
                const aiCost = computeAiHoleCost(humanCost);
                hole.cost = humanCost;

                const eff = resolveHoleEffectiveFilter(st, hole, isAltClick);
                if (eff.blockedReason) {
                    const uType = eff.desiredType === 'ai' ? 'ai' : 'human';
                    return {
                        blockedReason: eff.blockedReason,
                        desiredType: eff.desiredType,
                        unitType: uType,
                        cost: uType === 'ai' ? aiCost : humanCost,
                        humanCost,
                        aiCost,
                        responder: null,
                        willQueue: false,
                        isEscrowAny: false,
                        canAfford: false
                    };
                }

                if (eff.desiredType === 'human') {
                    const responder = pickIdleDefender(st, wall.xNorm, hole.yNorm, 'human', isAltClick);
                    return {
                        blockedReason: null,
                        desiredType: 'human',
                        unitType: 'human',
                        cost: humanCost,
                        humanCost,
                        aiCost,
                        responder,
                        willQueue: !responder,
                        isEscrowAny: false,
                        canAfford: st.money >= humanCost
                    };
                }

                if (eff.desiredType === 'ai') {
                    const responder = pickIdleDefender(st, wall.xNorm, hole.yNorm, 'ai', isAltClick);
                    return {
                        blockedReason: null,
                        desiredType: 'ai',
                        unitType: 'ai',
                        cost: aiCost,
                        humanCost,
                        aiCost,
                        responder,
                        willQueue: !responder,
                        isEscrowAny: false,
                        canAfford: st.money >= aiCost
                    };
                }

                const responder = pickIdleDefender(st, wall.xNorm, hole.yNorm, 'any', isAltClick);
                if (responder) {
                    if (responder.type === 'ai') {
                        return {
                            blockedReason: null,
                            desiredType: 'ai',
                            unitType: 'ai',
                            cost: aiCost,
                            humanCost,
                            aiCost,
                            responder,
                            willQueue: false,
                            isEscrowAny: false,
                            canAfford: st.money >= aiCost
                        };
                    }

                    if (st.money >= humanCost) {
                        return {
                            blockedReason: null,
                            desiredType: 'human',
                            unitType: 'human',
                            cost: humanCost,
                            humanCost,
                            aiCost,
                            responder,
                            willQueue: false,
                            isEscrowAny: false,
                            canAfford: true
                        };
                    }

                    if (st.money >= aiCost) {
                        const idleAi = pickIdleDefender(st, wall.xNorm, hole.yNorm, 'ai', isAltClick);
                        return {
                            blockedReason: null,
                            desiredType: 'ai',
                            unitType: 'ai',
                            cost: aiCost,
                            humanCost,
                            aiCost,
                            responder: idleAi,
                            willQueue: !idleAi,
                            isEscrowAny: false,
                            budgetFallback: true,
                            canAfford: true
                        };
                    }

                    return {
                        blockedReason: null,
                        desiredType: 'ai',
                        unitType: 'ai',
                        cost: aiCost,
                        humanCost,
                        aiCost,
                        responder: null,
                        willQueue: true,
                        isEscrowAny: false,
                        canAfford: false
                    };
                }

                if (st.money >= humanCost) {
                    return {
                        blockedReason: null,
                        desiredType: 'any',
                        unitType: 'any',
                        cost: humanCost,
                        humanCost,
                        aiCost,
                        responder: null,
                        willQueue: true,
                        isEscrowAny: true,
                        canAfford: true
                    };
                }

                if (st.money >= aiCost) {
                    return {
                        blockedReason: null,
                        desiredType: 'ai',
                        unitType: 'ai',
                        cost: aiCost,
                        humanCost,
                        aiCost,
                        responder: null,
                        willQueue: true,
                        isEscrowAny: false,
                        budgetFallback: true,
                        canAfford: true
                    };
                }

                return {
                    blockedReason: null,
                    desiredType: 'ai',
                    unitType: 'ai',
                    cost: aiCost,
                    humanCost,
                    aiCost,
                    responder: null,
                    willQueue: true,
                    isEscrowAny: false,
                    canAfford: false
                };
            }

            function assignDefenderToHole(defender, wall, hole, paidCost = 0) {
                defender.state = 'moving';
                defender.targetWallId = wall.id;
                defender.targetHoleId = hole.id;
                defender.patchProgress = 0;
                defender.patchDuration = 0;
                defender.paidCost = paidCost;
                defender.assignedOrder = state ? state.assignedSeq++ : 0;
                defender.weldSfxTimer = 0;
                rosterDirty = true;
            }

            function playDefenderDispatchSfx(defender) {
                if (defender.type === 'ai') audio.playAiDispatch();
                else audio.playHumanDispatch();
            }

            /**
             * Picks the highest-priority active worker to recall from a hole:
             * 1. Assigned Human first (so players can urgently pull a Human back to Base for the Core Shield).
             * 2. Otherwise the most recently assigned AI Bot (`assignedOrder` descending).
             */
            function pickWorkerToRecallFromHole(st, holeId) {
                const workers = getHoleDefenders(st, holeId);
                if (workers.length === 0) return null;
                const human = workers.find((d) => d.type === 'human');
                if (human) return human;
                const ais = workers.filter((d) => d.type === 'ai').sort((a, b) => b.assignedOrder - a.assignedOrder);
                return ais[0] || workers[0];
            }

            /**
             * Manual Recall / Abort Mechanic:
             * - Immediately transitions a `'moving'` or `'patching'` defender to `'returning'`.
             * - Clears `targetWallId` and `targetHoleId`, and forfeits `def.paidCost` (NO refund).
             * - If a recalled Human was actively `'patching'`, preserves the partial weld closure
             *   without ever enlarging the hole, and recomputes `hole.cost`.
             */
            function recallDefender(st, def) {
                if (!st || !def) return false;
                if (def.state !== 'moving' && def.state !== 'patching') return false;

                const wall = st.walls.find((w) => w.id === def.targetWallId);
                const hole = wall ? wall.holes.find((h) => h.id === def.targetHoleId) : null;

                if (def.type === 'human' && def.state === 'patching' && wall && hole) {
                    hole.logicalSizeNorm = Math.min(
                        hole.logicalSizeNorm,
                        Math.max(MIN_HOLE_NORM * 0.5, hole.logicalSizeNorm * (1 - def.patchProgress))
                    );
                    hole.cost = computeHoleCost(hole.logicalSizeNorm, wall.index);
                }

                def.state = 'returning';
                def.targetWallId = null;
                def.targetHoleId = null;
                def.paidCost = 0;
                def.patchProgress = 0;
                def.patchDuration = 0;
                def.weldSfxTimer = 0;

                if (hole) {
                    updateHoleLiveAperture(st, hole);
                }

                audio.playCancel();
                rosterDirty = true;
                spawnRingNorm(st, def.xNorm, def.yNorm, '#ffbe0b', 32, 0.34);
                addFloatingTextNorm(st, def.xNorm, def.yNorm - 0.03, 'RECALLED', '#ffbe0b');
                syncHUD(true);
                return true;
            }

            /**
             * Claims the oldest eligible queued ticket across all holes for an `idle` defender.
             */
            function tryClaimQueuedJob(st, defender) {
                if (defender.state !== 'idle') return false;
                let bestWall = null;
                let bestHole = null;
                let bestTicket = null;
                let bestTicketIdx = -1;

                for (const wall of st.walls) {
                    for (const hole of wall.holes) {
                        for (let ti = 0; ti < hole.queueTickets.length; ti++) {
                            const ticket = hole.queueTickets[ti];
                            if (ticket.desiredType !== 'any' && ticket.desiredType !== defender.type) continue;
                            if (
                                defender.type === 'human' &&
                                holeHasHumanAssignedOrQueued(st, hole, ticket.id)
                            ) {
                                continue;
                            }
                            if (!bestTicket || ticket.order < bestTicket.order) {
                                bestTicket = ticket;
                                bestTicketIdx = ti;
                                bestHole = hole;
                                bestWall = wall;
                            }
                        }
                    }
                }

                if (bestWall && bestHole && bestTicket) {
                    bestHole.queueTickets.splice(bestTicketIdx, 1);

                    let claimedCost = bestTicket.paidCost;
                    if (bestTicket.desiredType === 'any' && defender.type === 'ai') {
                        const aiCost = computeAiHoleCost(bestTicket.paidCost);
                        const refundDelta = Math.max(0, bestTicket.paidCost - aiCost);
                        if (refundDelta > 0) {
                            st.money += refundDelta;
                            audio.playEscrowRefund();
                            addFloatingTextNorm(
                                st,
                                bestWall.xNorm,
                                bestHole.yNorm - 0.035,
                                `+$${refundDelta} AI RATE`,
                                '#00f5d4'
                            );
                        }
                        claimedCost = aiCost;
                    }

                    assignDefenderToHole(defender, bestWall, bestHole, claimedCost);
                    playDefenderDispatchSfx(defender);
                    const col = defender.type === 'ai' ? '#c77dff' : '#39ff14';
                    spawnRingNorm(st, bestWall.xNorm, bestHole.yNorm, col, 28, 0.3);
                    return true;
                }
                return false;
            }

            function refundEscrow(st, amount, xNorm, yNorm, label = 'REFUND') {
                if (!amount || amount <= 0) return;
                st.money += amount;
                addFloatingTextNorm(st, xNorm, yNorm - 0.03, `+$${amount} ${label}`, '#39ff14');
            }

            function findHoleAtPointer(st, px, py) {
                const r = getArenaRect();
                if (py < r.top - 14 || py > r.bottom + 14) return null;

                let best = null;
                let bestDist = Infinity;
                const maxHitX = Math.max(28, canvasW * 0.032);

                for (const wall of st.walls) {
                    const wx = normToPxX(wall.xNorm);
                    const dx = Math.abs(px - wx);
                    if (dx > maxHitX) continue;

                    for (const hole of wall.holes) {
                        const hy = normToPxY(hole.yNorm);
                        const visualNorm = Math.max(hole.currentSizeNorm, hole.logicalSizeNorm * 0.5);
                        const halfH = Math.max(20, (visualNorm * r.height) * 0.5 + 10);
                        const dy = Math.abs(py - hy);
                        if (dy <= halfH) {
                            const d = Math.hypot(dx, dy);
                            if (d < bestDist) {
                                bestDist = d;
                                best = { wall, hole };
                            }
                        }
                    }
                }
                return best;
            }

            /**
             * Finds a `'moving'` defender sprite under `(px, py)` in open arena space for direct recall.
             */
            function findMovingDefenderAtPointer(st, px, py) {
                let best = null;
                let bestDist = DEFENDER_SPRITE_HIT_PX;

                for (const d of st.defenders) {
                    if (d.state !== 'moving') continue;
                    const dx = px - normToPxX(d.xNorm);
                    const dy = py - normToPxY(d.yNorm);
                    const dist = Math.hypot(dx, dy);
                    if (dist <= bestDist) {
                        bestDist = dist;
                        best = d;
                    }
                }
                return best;
            }

            /**
             * Executes a dispatch or queue action onto `hole` using `useAltUnit`.
             */
            function executeHoleDispatch(wall, hole, useAltUnit) {
                const plan = planHoleAction(state, wall, hole, useAltUnit);
                if (plan.blockedReason) {
                    audio.playError();
                    const errCol = plan.blockedReason === 'MAX 1 HUMAN' ? '#ffbe0b' : '#ff1e56';
                    addFloatingTextNorm(state, wall.xNorm, hole.yNorm - 0.03, plan.blockedReason, errCol);
                    return;
                }

                if (!plan.canAfford) {
                    audio.playError();
                    addFloatingTextNorm(state, wall.xNorm, hole.yNorm - 0.03, `NEED $${plan.cost}!`, '#ff1e56');
                    return;
                }

                const cost = plan.cost;
                state.money -= cost;
                if (plan.budgetFallback || (plan.isEscrowAny && state.defenders.some((d) => d.type === 'ai'))) {
                    tutorialNote('queue-escrow');
                }

                if (plan.responder && !plan.willQueue) {
                    const responder = plan.responder;
                    assignDefenderToHole(responder, wall, hole, cost);
                    playDefenderDispatchSfx(responder);
                    const col = responder.type === 'ai' ? '#c77dff' : '#39ff14';
                    spawnRingNorm(state, wall.xNorm, hole.yNorm, col, 32, 0.34);
                    spawnParticlesNorm(state, wall.xNorm, hole.yNorm, col, 8, 40, 110);
                    addFloatingTextNorm(
                        state,
                        wall.xNorm,
                        hole.yNorm - 0.03,
                        `-$${cost} ${responder.label}`,
                        col
                    );
                } else {
                    hole.queueTickets.push({
                        id: state.nextId++,
                        order: state.queueSeq++,
                        desiredType: plan.desiredType,
                        paidCost: cost
                    });
                    audio.playQueue();
                    const qCol = plan.desiredType === 'ai' ? '#c77dff' : '#fee440';
                    spawnRingNorm(state, wall.xNorm, hole.yNorm, qCol, 34, 0.38);
                    const tag = plan.desiredType === 'any' ? 'QUEUED' : `Q:${plan.desiredType.toUpperCase()}`;
                    addFloatingTextNorm(state, wall.xNorm, hole.yNorm - 0.03, `${tag} -$${cost}`, qCol);
                }

                syncHUD(true);
            }

            /**
             * Unified Arena Click / Tap / Long-Press Router.
             */
            function handleArenaClick(px, py, opts = false) {
                if (gameMode !== 'playing' || !state) return;

                const isAltClick = typeof opts === 'boolean' ? opts : Boolean(opts && opts.isAltClick);
                const forceAltDispatch = typeof opts === 'object' && opts ? Boolean(opts.forceAltDispatch) : false;
                const isRecallModeClick = typeof opts === 'object' && opts ? Boolean(opts.isRecallModeClick) : false;

                const hit = findHoleAtPointer(state, px, py);

                if (!hit) {
                    const movingDef = findMovingDefenderAtPointer(state, px, py);
                    if (movingDef) {
                        recallDefender(state, movingDef);
                    }
                    return;
                }

                const { wall, hole } = hit;

                if (forceAltDispatch) {
                    executeHoleDispatch(wall, hole, true);
                    return;
                }

                if (isAltClick || isRecallModeClick) {
                    if (hole.queueTickets.length > 0) {
                        const canceledTicket = hole.queueTickets.pop();
                        hole.cost = computeHoleCost(hole.logicalSizeNorm, wall.index);
                        audio.playCancel();
                        refundEscrow(state, canceledTicket.paidCost, wall.xNorm, hole.yNorm, 'CANCELED');
                        syncHUD(true);
                        return;
                    }

                    const workerToRecall = pickWorkerToRecallFromHole(state, hole.id);
                    if (workerToRecall) {
                        recallDefender(state, workerToRecall);
                        return;
                    }

                    if (isRecallModeClick && !isAltClick) {
                        addFloatingTextNorm(state, wall.xNorm, hole.yNorm - 0.03, 'NO UNIT TO RECALL', '#8499be');
                        return;
                    }

                    executeHoleDispatch(wall, hole, true);
                    return;
                }

                executeHoleDispatch(wall, hole, false);
            }

            function buyDefender(type) {
                if (gameMode !== 'playing' || !state) return;
                const offer = purchaseOffer(state, type);
                if (!offer.affordable) {
                    audio.playError();
                    addFloatingTextNorm(state, 0.5, 0.9, `NEED $${offer.price}`, '#ff1e56');
                    return;
                }

                state.money -= offer.price;
                if (type === 'ai') state.aisBought += 1;
                else state.humansBought += 1;

                const def = addDefender(state, type);
                const col = type === 'ai' ? '#c77dff' : '#39ff14';
                audio.playBuy();
                spawnRingNorm(state, def.xNorm, def.yNorm, col, 46, 0.45);
                spawnParticlesNorm(state, def.xNorm, def.yNorm, col, 16, 50, 150);
                triggerAlert(
                    type === 'ai'
                        ? `${def.label} ONLINE — 0.15× PATCH RATE · PAIR WITH HUMAN FOR 0% REGRESSION`
                        : `${def.label} ONLINE — SUPERVISES AI BOTS + POWERS CORE SHIELD`,
                    type === 'ai' ? 'violet' : 'cyan'
                );

                tryClaimQueuedJob(state, def);
                syncHUD(true);
            }

            function buyWall() {
                if (gameMode !== 'playing' || !state) return;
                const offer = purchaseOffer(state, 'wall');
                if (offer.capped) {
                    audio.playError();
                    triggerAlert('MAXIMUM FIREWALL LAYERS REACHED', 'amber');
                    return;
                }
                if (!offer.affordable) {
                    audio.playError();
                    addFloatingTextNorm(state, 0.5, 0.9, `NEED $${offer.price}`, '#ff1e56');
                    return;
                }

                state.money -= offer.price;
                state.wallsBought += 1;
                const newWall = addWall(state, true);
                audio.playBuy();
                spawnRingNorm(state, newWall.targetXNorm, 0.5, '#00f5d4', 85, 0.6);
                triggerAlert(
                    `FIREWALL W${state.walls.length} DEPLOYED (${newWall.costFactor.toFixed(2).replace(/\.00$/, '')}× PATCH COST)`,
                    'cyan'
                );
                syncHUD(true);
            }
