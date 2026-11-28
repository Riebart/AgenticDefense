            /* =========================================================================
             * 11. CANVAS RENDERER (Dynamic 0.15× Pricing, Synergy Arcs & Recall Cues)
             * ========================================================================= */
            function render() {
                ctx.save();
                ctx.clearRect(0, 0, canvasW, canvasH);

                if (state && state.screenShake > 0.2) {
                    const sx = (Math.random() - 0.5) * state.screenShake * 1.6;
                    const sy = (Math.random() - 0.5) * state.screenShake * 1.6;
                    ctx.translate(sx, sy);
                }

                const r = getArenaRect();
                drawArenaGrid(r);

                if (!state) {
                    ctx.restore();
                    return;
                }

                drawHomeBasePaddleAndCore(state, r);
                drawWallsAndHoles(state, r);
                drawHoverDispatchPreview(state, r);
                drawAttacker(state, r);
                drawSynergyLinks(state);
                drawDefenders(state, r);
                drawBalls(state, r);
                drawEffects(state);

                ctx.restore();
            }

            function drawArenaGrid(r) {
                ctx.save();
                ctx.strokeStyle = 'rgba(0, 245, 212, 0.045)';
                ctx.lineWidth = 1;
                const step = 38;
                ctx.beginPath();
                for (let x = 0; x <= canvasW; x += step) {
                    ctx.moveTo(x, 0);
                    ctx.lineTo(x, canvasH);
                }
                for (let y = 0; y <= canvasH; y += step) {
                    ctx.moveTo(0, y);
                    ctx.lineTo(canvasW, y);
                }
                ctx.stroke();

                ctx.strokeStyle = recallMode ? 'rgba(255, 190, 11, 0.45)' : 'rgba(0, 187, 249, 0.28)';
                ctx.lineWidth = recallMode ? 2 : 1.5;
                ctx.beginPath();
                ctx.moveTo(0, r.top);
                ctx.lineTo(canvasW, r.top);
                ctx.moveTo(0, r.bottom);
                ctx.lineTo(canvasW, r.bottom);
                ctx.stroke();
                ctx.restore();
            }

            function drawHomeBasePaddleAndCore(st, r) {
                const homeX = normToPxX(HOME_BASE_X_NORM);
                const padX = normToPxX(PADDLE_X_NORM);
                const coreX = normToPxX(CORE_X_NORM);
                const pulse = 0.65 + 0.35 * Math.sin(st.elapsed * 3.8);
                const pad = getPaddleState(st);

                ctx.save();
                // 1. Home Base staging line + docking rings
                ctx.strokeStyle = 'rgba(0, 245, 212, 0.2)';
                ctx.setLineDash([4, 6]);
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(homeX, r.top + 6);
                ctx.lineTo(homeX, r.bottom - 6);
                ctx.stroke();
                ctx.setLineDash([]);

                for (const d of st.defenders) {
                    const slotY = normToPxY(d.homeYNorm);
                    const isBurn = d.state === 'burned_out' || d.state === 'returning_burnout';
                    ctx.strokeStyle = isBurn
                        ? 'rgba(255, 30, 86, 0.38)'
                        : d.type === 'ai'
                            ? 'rgba(199, 125, 255, 0.24)'
                            : 'rgba(57, 255, 20, 0.24)';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.arc(homeX, slotY, 13, 0, Math.PI * 2);
                    ctx.stroke();
                }

                ctx.font = '800 9px Orbitron, sans-serif';
                ctx.fillStyle = 'rgba(0, 245, 212, 0.58)';
                ctx.textAlign = 'center';
                ctx.fillText('BASE', homeX, r.top - 10);

                // 2. Arkanoid Intercept Paddle Rail & Energy Bar
                ctx.strokeStyle = pad.active ? 'rgba(0, 245, 212, 0.16)' : 'rgba(255, 30, 86, 0.14)';
                ctx.setLineDash([2, 6]);
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(padX, r.top + 4);
                ctx.lineTo(padX, r.bottom - 4);
                ctx.stroke();
                ctx.setLineDash([]);

                ctx.font = '800 8.5px Orbitron, sans-serif';
                ctx.fillStyle = pad.active ? 'rgba(0, 245, 212, 0.78)' : 'rgba(255, 117, 151, 0.55)';
                ctx.fillText(pad.active ? 'SHIELD' : 'OFFLINE', padX, r.top - 10);

                if (pad.active && pad.champion) {
                    const champ = pad.champion;
                    const champPxX = normToPxX(champ.xNorm);
                    const champPxY = normToPxY(champ.yNorm) + Math.sin(champ.bobPhase) * 2.5;
                    const padCenterY = normToPxY(pad.yNorm);
                    const padHeightPx = Math.max(8, pad.heightNorm * r.height);
                    const hpPct = champ.hp / champ.maxHp;

                    const padColor = st.paddleFlash > 0.15
                        ? '#ffffff'
                        : hpPct > 0.5
                            ? '#00f5d4'
                            : hpPct > 0.2
                                ? '#ffbe0b'
                                : '#ff1e56';

                    ctx.save();
                    ctx.strokeStyle = hpPct > 0.5
                        ? 'rgba(0, 245, 212, 0.36)'
                        : hpPct > 0.2
                            ? 'rgba(255, 190, 11, 0.38)'
                            : 'rgba(255, 30, 86, 0.42)';
                    ctx.lineWidth = 1.5;
                    ctx.setLineDash([3, 4]);
                    ctx.beginPath();
                    ctx.moveTo(champPxX + 10, champPxY);
                    ctx.quadraticCurveTo(
                        (champPxX + padX) * 0.5,
                        (champPxY + padCenterY) * 0.5,
                        padX - 4,
                        padCenterY
                    );
                    ctx.stroke();
                    ctx.setLineDash([]);
                    ctx.restore();

                    ctx.save();
                    const recoilShift = st.paddleFlash * 4;
                    ctx.fillStyle = '#07222c';
                    ctx.strokeStyle = padColor;
                    ctx.shadowColor = padColor;
                    ctx.shadowBlur = 14 + st.paddleFlash * 14;
                    ctx.lineWidth = 2.4;
                    ctx.beginPath();
                    ctx.roundRect(padX - 4.5 + recoilShift, padCenterY - padHeightPx * 0.5, 9, padHeightPx, 4.5);
                    ctx.fill();
                    ctx.stroke();

                    ctx.shadowBlur = 0;
                    ctx.fillStyle = padColor;
                    ctx.fillRect(padX - 1.2 + recoilShift, padCenterY - padHeightPx * 0.42, 2.4, padHeightPx * 0.84);

                    ctx.font = '700 9px "Share Tech Mono", monospace';
                    ctx.fillStyle = padColor;
                    ctx.textAlign = 'center';
                    ctx.fillText(
                        `${Math.round(hpPct * 100)}%`,
                        padX,
                        Math.max(r.top + 10, padCenterY - padHeightPx * 0.5 - 5)
                    );
                    ctx.restore();
                } else {
                    const ghostY = normToPxY(pad.yNorm);
                    ctx.save();
                    ctx.strokeStyle = 'rgba(255, 30, 86, 0.28)';
                    ctx.lineWidth = 1.2;
                    ctx.strokeRect(padX - 3, ghostY - 12, 6, 24);
                    ctx.restore();
                }

                // 3. Protected Core glowing barrier
                const grad = ctx.createLinearGradient(coreX - 20, 0, canvasW, 0);
                grad.addColorStop(0, 'rgba(0, 245, 212, 0)');
                grad.addColorStop(0.5, `rgba(0, 245, 212, ${0.16 + pulse * 0.1})`);
                grad.addColorStop(1, 'rgba(0, 187, 249, 0.32)');
                ctx.fillStyle = grad;
                ctx.fillRect(coreX - 20, r.top, canvasW - coreX + 20, r.height);

                ctx.strokeStyle = '#00f5d4';
                ctx.shadowColor = '#00f5d4';
                ctx.shadowBlur = 16;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(coreX, r.top + 2);
                ctx.lineTo(coreX, r.bottom - 2);
                ctx.stroke();

                const cy = r.top + r.height * 0.5;
                const emblemX = Math.min(canvasW - 14, coreX + 16);
                ctx.fillStyle = '#061724';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(emblemX, cy, 12, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = '#00f5d4';
                ctx.beginPath();
                ctx.arc(emblemX, cy, 4.5 + pulse * 2, 0, Math.PI * 2);
                ctx.fill();

                ctx.shadowBlur = 0;
                ctx.font = '800 9px Orbitron, sans-serif';
                ctx.fillText('CORE', coreX + 3, r.top - 10);
                ctx.restore();
            }

            function formatHolePillBadge(hole, workers, patchingWorkers, shownCost) {
                const qCount = hole.queueTickets.length;

                if (patchingWorkers.length > 0) {
                    const hCount = workers.filter((d) => d.type === 'human').length;
                    const aiCount = workers.filter((d) => d.type === 'ai').length;
                    const avgProgress =
                        patchingWorkers.reduce((sum, d) => sum + d.patchProgress, 0) /
                        patchingWorkers.length;
                    const pct = Math.round(avgProgress * 100);

                    let teamTag;
                    if (hCount > 0 && aiCount > 0) {
                        teamTag = `H+${aiCount}AI`;
                    } else if (hCount > 0) {
                        teamTag = 'H';
                    } else if (aiCount > 1) {
                        teamTag = `${aiCount}×AI`;
                    } else {
                        teamTag = 'AI';
                    }
                    const qSuffix = qCount > 0 ? `·${qCount}Q` : '';
                    return `${teamTag} ${pct}%${qSuffix}`;
                }

                if (workers.length > 0) {
                    const hCount = workers.filter((d) => d.type === 'human').length;
                    const aiCount = workers.filter((d) => d.type === 'ai').length;
                    let moveTag;
                    if (hCount > 0 && aiCount > 0) {
                        moveTag = `H+${aiCount}AI`;
                    } else if (workers.length === 1) {
                        moveTag = workers[0].label;
                    } else {
                        moveTag = `${aiCount}×AI`;
                    }
                    return qCount > 0 ? `${moveTag} · ${qCount}Q` : moveTag;
                }

                if (qCount > 0) {
                    return `+$${shownCost} · ${qCount}Q`;
                }

                return `$${shownCost}`;
            }

            function drawWallsAndHoles(st, r) {
                const pulse = 0.5 + 0.5 * Math.sin(st.elapsed * 6);

                for (let wi = 0; wi < st.walls.length; wi++) {
                    const wall = st.walls[wi];
                    const wx = normToPxX(wall.xNorm);
                    const sortedHoles = [...wall.holes].sort((a, b) => a.yNorm - b.yNorm);

                    const hue = Math.min(255, 178 + wi * 14);
                    const wallColor = wall.flash > 0.12 ? '#fee440' : `hsl(${hue}, 100%, 56%)`;

                    ctx.save();
                    const label = `W${wi + 1} · ${wall.costFactor.toFixed(2).replace(/\.00$/, '')}×`;
                    ctx.font = '700 10px "Share Tech Mono", monospace';
                    const tw = ctx.measureText(label).width + 10;
                    ctx.fillStyle = 'rgba(7, 11, 26, 0.9)';
                    ctx.strokeStyle = wallColor;
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.roundRect(wx - tw * 0.5, r.top - 26, tw, 18, 4);
                    ctx.fill();
                    ctx.stroke();

                    ctx.fillStyle = '#e8f7ff';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(label, wx, r.top - 16.5);
                    ctx.restore();

                    ctx.save();
                    ctx.strokeStyle = wallColor;
                    ctx.shadowColor = wallColor;
                    ctx.shadowBlur = 12 + wall.flash * 12;
                    ctx.lineWidth = 8;
                    ctx.lineCap = 'butt';

                    let cursorY = r.top;
                    for (const hole of sortedHoles) {
                        const hy = normToPxY(hole.yNorm);
                        const halfPx = (hole.currentSizeNorm * r.height) * 0.5;
                        const hTop = Math.max(r.top, hy - halfPx);
                        const hBot = Math.min(r.bottom, hy + halfPx);
                        if (hTop > cursorY + 0.5) {
                            ctx.beginPath();
                            ctx.moveTo(wx, cursorY);
                            ctx.lineTo(wx, hTop);
                            ctx.stroke();
                        }
                        cursorY = Math.max(cursorY, hBot);
                    }
                    if (cursorY < r.bottom - 0.5) {
                        ctx.beginPath();
                        ctx.moveTo(wx, cursorY);
                        ctx.lineTo(wx, r.bottom);
                        ctx.stroke();
                    }

                    ctx.shadowBlur = 0;
                    ctx.strokeStyle = 'rgba(235, 255, 255, 0.72)';
                    ctx.lineWidth = 1.6;
                    cursorY = r.top;
                    for (const hole of sortedHoles) {
                        const hy = normToPxY(hole.yNorm);
                        const halfPx = (hole.currentSizeNorm * r.height) * 0.5;
                        const hTop = Math.max(r.top, hy - halfPx);
                        const hBot = Math.min(r.bottom, hy + halfPx);
                        if (hTop > cursorY + 0.5) {
                            ctx.beginPath();
                            ctx.moveTo(wx, cursorY);
                            ctx.lineTo(wx, hTop);
                            ctx.stroke();
                        }
                        cursorY = Math.max(cursorY, hBot);
                    }
                    if (cursorY < r.bottom - 0.5) {
                        ctx.beginPath();
                        ctx.moveTo(wx, cursorY);
                        ctx.lineTo(wx, r.bottom);
                        ctx.stroke();
                    }
                    ctx.restore();

                    for (const hole of sortedHoles) {
                        const hy = normToPxY(hole.yNorm);
                        const openPx = Math.max(4, hole.currentSizeNorm * r.height);
                        const halfPx = openPx * 0.5;

                        const isHovered = gameMode === 'playing' && pointer.hovered && pointer.hovered.hole.id === hole.id;
                        const isLocked = wi === 0 && st.attacker.lockedHoleIds.includes(hole.id);
                        const workers = getHoleDefenders(st, hole.id);
                        const patchingWorkers = workers.filter((d) => d.state === 'patching');
                        const isPatching = patchingWorkers.length > 0;
                        const hasQueue = hole.queueTickets.length > 0;
                        const hasHumanWorker = workers.some((d) => d.type === 'human');
                        const hasAiWorker = workers.some((d) => d.type === 'ai');
                        const activeSynergy = isHoleInActiveSynergy(st, hole.id);

                        const plan = planHoleAction(st, wall, hole, false);
                        const canAfford = plan.canAfford;

                        ctx.save();

                        if (isPatching && hole.logicalSizeNorm > hole.currentSizeNorm + 0.008) {
                            const logHalfPx = (hole.logicalSizeNorm * r.height) * 0.5;
                            ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
                            ctx.lineWidth = 1;
                            ctx.setLineDash([2, 3]);
                            ctx.beginPath();
                            ctx.moveTo(wx - 7, hy - logHalfPx);
                            ctx.lineTo(wx + 7, hy - logHalfPx);
                            ctx.moveTo(wx - 7, hy + logHalfPx);
                            ctx.lineTo(wx + 7, hy + logHalfPx);
                            ctx.stroke();
                            ctx.setLineDash([]);
                        }

                        ctx.fillStyle = activeSynergy
                            ? `rgba(0, 245, 212, ${0.22 + pulse * 0.14})`
                            : isPatching
                                ? `rgba(57, 255, 20, ${0.16 + pulse * 0.1})`
                                : hasQueue
                                    ? 'rgba(254, 228, 64, 0.2)'
                                    : isLocked
                                        ? `rgba(255, 30, 86, ${0.24 + pulse * 0.14})`
                                        : 'rgba(255, 30, 86, 0.13)';
                        ctx.fillRect(wx - 6, hy - halfPx, 12, openPx);

                        let capColor;
                        if (recallMode && isHovered && (hasQueue || workers.length > 0)) {
                            capColor = '#ffbe0b';
                        } else if (activeSynergy || (hasHumanWorker && hasAiWorker)) {
                            capColor = '#00f5d4';
                        } else if (hasHumanWorker) {
                            capColor = '#39ff14';
                        } else if (hasAiWorker) {
                            capColor = '#c77dff';
                        } else if (hasQueue) {
                            capColor = '#fee440';
                        } else if (isLocked) {
                            capColor = '#ff1e56';
                        } else if (isHovered) {
                            capColor = '#00f5d4';
                        } else if (plan.unitType === 'ai') {
                            capColor = '#c77dff';
                        } else {
                            capColor = '#ffbe0b';
                        }

                        ctx.strokeStyle = capColor;
                        ctx.lineWidth = isHovered || isLocked || activeSynergy ? 3 : 2;
                        ctx.shadowColor = capColor;
                        ctx.shadowBlur = isHovered || isLocked || activeSynergy ? 12 : 6;
                        ctx.beginPath();
                        ctx.moveTo(wx - 8, hy - halfPx);
                        ctx.lineTo(wx + 8, hy - halfPx);
                        ctx.moveTo(wx - 8, hy + halfPx);
                        ctx.lineTo(wx + 8, hy + halfPx);
                        ctx.stroke();
                        ctx.shadowBlur = 0;

                        if (isLocked) {
                            ctx.strokeStyle = '#ff1e56';
                            ctx.lineWidth = 1.5;
                            ctx.beginPath();
                            ctx.arc(wx, hy, 14 + pulse * 3, 0, Math.PI * 2);
                            ctx.stroke();
                        }

                        let topTagOffsetPx = hy - halfPx - 6;
                        if (hole.foothold && wi < st.walls.length - 1) {
                            const sc = 1 + Math.sin(hole.foothold.pulse) * 0.18;
                            ctx.fillStyle = '#ff6b00';
                            ctx.shadowColor = '#ff6b00';
                            ctx.shadowBlur = 12;
                            ctx.beginPath();
                            ctx.moveTo(wx + 14 * sc, hy);
                            ctx.lineTo(wx + 4, hy - 6 * sc);
                            ctx.lineTo(wx + 4, hy + 6 * sc);
                            ctx.closePath();
                            ctx.fill();
                            ctx.shadowBlur = 0;

                            ctx.fillStyle = '#ff9f1c';
                            ctx.font = '800 8.5px Orbitron, sans-serif';
                            ctx.textAlign = 'center';
                            ctx.fillText('SHELL', wx, topTagOffsetPx);
                            topTagOffsetPx -= 12;
                        } else if (hole.breachHits > 0 && wi < st.walls.length - 1) {
                            ctx.fillStyle = '#ff7597';
                            ctx.font = '700 9px "Share Tech Mono", monospace';
                            ctx.textAlign = 'center';
                            ctx.fillText(`${hole.breachHits}/${st.cfg.footholdHits}`, wx, topTagOffsetPx + 1);
                            topTagOffsetPx -= 11;
                        }

                        if (activeSynergy) {
                            const supText = 'SUPERVISED';
                            ctx.font = '800 8px Orbitron, sans-serif';
                            const supW = ctx.measureText(supText).width + 8;
                            const supH = 12;
                            const supY = Math.max(r.top + 8, topTagOffsetPx - 5);

                            ctx.fillStyle = 'rgba(4, 24, 32, 0.92)';
                            ctx.strokeStyle = '#00f5d4';
                            ctx.shadowColor = '#00f5d4';
                            ctx.shadowBlur = 8;
                            ctx.lineWidth = 1;
                            ctx.beginPath();
                            ctx.roundRect(wx - supW * 0.5, supY - supH * 0.5, supW, supH, 3);
                            ctx.fill();
                            ctx.stroke();
                            ctx.shadowBlur = 0;

                            ctx.fillStyle = '#00f5d4';
                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'middle';
                            ctx.fillText(supText, wx, supY + 0.5);
                        }

                        const badgeText = formatHolePillBadge(hole, workers, patchingWorkers, plan.cost);

                        ctx.font = '700 10.5px "Share Tech Mono", monospace';
                        const pillW = Math.max(34, ctx.measureText(badgeText).width + 10);
                        const pillH = 17;
                        const pillX = wx - pillW * 0.5;
                        const pillY = hy - pillH * 0.5;

                        ctx.fillStyle = workers.length > 0
                            ? 'rgba(8, 28, 22, 0.93)'
                            : hasQueue
                                ? 'rgba(30, 24, 6, 0.94)'
                                : canAfford
                                    ? 'rgba(8, 12, 28, 0.92)'
                                    : 'rgba(36, 8, 18, 0.92)';
                        ctx.beginPath();
                        ctx.roundRect(pillX, pillY, pillW, pillH, 4);
                        ctx.fill();

                        ctx.strokeStyle = workers.length > 0 || hasQueue || isHovered
                            ? capColor
                            : canAfford
                                ? (isLocked ? '#ff1e56' : plan.unitType === 'ai' ? '#c77dff' : '#ffbe0b')
                                : '#ff1e56';
                        ctx.lineWidth = isHovered ? 2 : 1.2;
                        ctx.stroke();

                        ctx.fillStyle = workers.length > 0 || hasQueue
                            ? capColor
                            : canAfford
                                ? (plan.unitType === 'ai' ? '#f1dbff' : '#ffffff')
                                : '#ff7597';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(badgeText, wx, hy + 0.5);

                        if (isHovered) {
                            ctx.font = '700 9px "Share Tech Mono", monospace';
                            if (recallMode) {
                                if (hasQueue) {
                                    const topTicket = hole.queueTickets[hole.queueTickets.length - 1];
                                    ctx.fillStyle = '#fee440';
                                    ctx.fillText(`CANCEL Q (+$${topTicket.paidCost})`, wx, hy + halfPx + 11);
                                } else if (workers.length > 0) {
                                    const target = pickWorkerToRecallFromHole(st, hole.id);
                                    ctx.fillStyle = '#ffbe0b';
                                    ctx.fillText(`RECALL ${target ? target.label : 'UNIT'} (NO REFUND)`, wx, hy + halfPx + 11);
                                } else {
                                    ctx.fillStyle = '#8499be';
                                    ctx.fillText('RECALL MODE · UNTOUCHED', wx, hy + halfPx + 11);
                                }
                            } else if (plan.blockedReason) {
                                ctx.fillStyle = '#ffbe0b';
                                ctx.fillText(plan.blockedReason, wx, hy + halfPx + 11);
                            } else {
                                const uType = plan.unitType === 'ai' ? 'ai' : 'human';
                                const estSec = computeScaledWeldDuration(hole.logicalSizeNorm, uType);
                                const costPrefix = workers.length > 0 ? `+$${plan.cost} · ` : `$${plan.cost} · `;
                                let subHint = `${costPrefix}${estSec.toFixed(1)}s`;

                                if (plan.isEscrowAny) {
                                    subHint = `$${plan.cost} ESCROW (AI:$${plan.aiCost})`;
                                } else if (uType === 'human') {
                                    const estHp = Math.round(estSec * getHumanWeldDrainRate(st));
                                    subHint += ` · -${estHp}%HP`;
                                } else {
                                    const humanSupervisedNow = isHoleActivelySupervised(st, hole.id);
                                    subHint += humanSupervisedNow ? ' · AI 0%REG' : ' · AI 0.15×';
                                }

                                ctx.fillStyle = plan.isEscrowAny
                                    ? '#fee440'
                                    : uType === 'ai'
                                        ? (isHoleActivelySupervised(st, hole.id) ? '#00f5d4' : '#e5c2ff')
                                        : '#9ef01a';
                                ctx.fillText(subHint, wx, hy + halfPx + 11);
                            }
                        }

                        ctx.restore();
                    }
                }
            }

            function drawHoverDispatchPreview(st) {
                if (gameMode !== 'playing' || !pointer.hovered || recallMode) return;
                const { wall, hole } = pointer.hovered;

                const plan = planHoleAction(st, wall, hole, false);
                if (plan.blockedReason) return;

                let preview = null;
                if (plan.responder && !plan.willQueue) {
                    preview = { defender: plan.responder, queued: false };
                } else {
                    preview = previewResponder(st, wall.xNorm, hole, plan.desiredType);
                }
                if (!preview) return;

                const d = preview.defender;
                const canAfford = plan.canAfford;

                ctx.save();
                ctx.strokeStyle = !canAfford
                    ? 'rgba(255, 30, 86, 0.45)'
                    : preview.queued
                        ? 'rgba(254, 228, 64, 0.55)'
                        : d.type === 'ai'
                            ? 'rgba(199, 125, 255, 0.65)'
                            : 'rgba(57, 255, 20, 0.65)';
                ctx.lineWidth = 1.5;
                ctx.setLineDash([5, 5]);
                ctx.beginPath();
                ctx.moveTo(normToPxX(d.xNorm), normToPxY(d.yNorm));
                if (preview.queued && d.state !== 'idle') {
                    ctx.lineTo(normToPxX(HOME_BASE_X_NORM), normToPxY(d.homeYNorm));
                }
                ctx.lineTo(normToPxX(wall.xNorm), normToPxY(hole.yNorm));
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.restore();
            }

            function drawSynergyLinks(st) {
                for (const wall of st.walls) {
                    for (const hole of wall.holes) {
                        const patching = getHolePatchingDefenders(st, hole.id);
                        if (patching.length < 2) continue;

                        const human = patching.find((d) => d.type === 'human');
                        if (!human) continue;

                        const ais = patching.filter((d) => d.type === 'ai');
                        if (ais.length === 0) continue;

                        const hx = normToPxX(human.xNorm);
                        const hy = normToPxY(human.yNorm);
                        const pulse = 0.6 + 0.4 * Math.sin(st.elapsed * 10 + hole.id);

                        for (let i = 0; i < ais.length; i++) {
                            const ai = ais[i];
                            const ax = normToPxX(ai.xNorm);
                            const ay = normToPxY(ai.yNorm);
                            const dist = Math.max(12, Math.abs(ay - hy));
                            const bulgeX = 16 + Math.min(20, dist * 0.42) + Math.sin(st.elapsed * 9 + i * 1.7) * 3;
                            const ctrlX = Math.max(hx, ax) + bulgeX;
                            const ctrlY = (hy + ay) * 0.5;

                            const grad = ctx.createLinearGradient(hx, hy, ax, ay);
                            grad.addColorStop(0, '#00f5d4');
                            grad.addColorStop(0.5, '#7bf1ff');
                            grad.addColorStop(1, '#c77dff');

                            ctx.save();
                            ctx.strokeStyle = grad;
                            ctx.shadowColor = '#00f5d4';
                            ctx.shadowBlur = 12 + pulse * 6;
                            ctx.lineWidth = 2.4;
                            ctx.beginPath();
                            ctx.moveTo(hx + 6, hy);
                            ctx.quadraticCurveTo(ctrlX, ctrlY, ax + 6, ay);
                            ctx.stroke();

                            ctx.shadowBlur = 0;
                            ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
                            ctx.lineWidth = 1;
                            ctx.setLineDash([4, 5]);
                            ctx.lineDashOffset = -(st.elapsed * 28);
                            ctx.beginPath();
                            ctx.moveTo(hx + 6, hy);
                            ctx.quadraticCurveTo(ctrlX, ctrlY, ax + 6, ay);
                            ctx.stroke();
                            ctx.setLineDash([]);
                            ctx.restore();
                        }
                    }
                }
            }

            function drawAttacker(st) {
                const att = st.attacker;
                const ax = normToPxX(ATTACKER_X_NORM) - att.recoil * 7;
                const ay = normToPxY(att.yNorm);
                const wall1 = st.walls[0];
                const locked = getLockedWall1Holes(st);
                const isLocked = locked.length > 0 && wall1;
                const isOverdrive = att.status === 'OVERDRIVE';

                ctx.save();
                if (isLocked) {
                    const narrowRad = ((att.spreadDeg / 3) * Math.PI) / 180;
                    const wx = normToPxX(wall1.xNorm);
                    for (const lh of locked) {
                        const hy = normToPxY(lh.yNorm);
                        const ang = Math.atan2(hy - ay, Math.max(24, wx - (ax + 14)));
                        const dist = Math.hypot(wx - (ax + 14), hy - ay);

                        const grad = ctx.createLinearGradient(ax + 14, ay, wx, hy);
                        grad.addColorStop(0, 'rgba(255, 30, 86, 0.34)');
                        grad.addColorStop(1, 'rgba(255, 30, 86, 0.06)');
                        ctx.fillStyle = grad;
                        ctx.beginPath();
                        ctx.moveTo(ax + 14, ay);
                        ctx.arc(ax + 14, ay, dist, ang - narrowRad * 0.5, ang + narrowRad * 0.5);
                        ctx.closePath();
                        ctx.fill();

                        ctx.strokeStyle = 'rgba(255, 55, 115, 0.6)';
                        ctx.lineWidth = 1.2;
                        ctx.setLineDash([5, 5]);
                        ctx.beginPath();
                        ctx.moveTo(ax + 14, ay);
                        ctx.lineTo(wx, hy);
                        ctx.stroke();
                        ctx.setLineDash([]);
                    }
                } else {
                    const spreadRad = (att.spreadDeg * Math.PI) / 180;
                    const dxW1 = wall1 ? Math.max(30, normToPxX(wall1.xNorm) - (ax + 14)) : 180;
                    const coneLen = Math.min(canvasW * 0.55, dxW1 / Math.max(0.35, Math.cos(att.scanAngleRad)));
                    const endX = ax + 14 + Math.cos(att.scanAngleRad) * coneLen;
                    const endY = ay + Math.sin(att.scanAngleRad) * coneLen;

                    const grad = ctx.createLinearGradient(ax + 14, ay, endX, endY);
                    grad.addColorStop(0, isOverdrive ? 'rgba(254, 228, 64, 0.26)' : 'rgba(255, 30, 86, 0.22)');
                    grad.addColorStop(1, 'rgba(255, 30, 86, 0.01)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.moveTo(ax + 14, ay);
                    ctx.arc(ax + 14, ay, coneLen, att.scanAngleRad - spreadRad * 0.5, att.scanAngleRad + spreadRad * 0.5);
                    ctx.closePath();
                    ctx.fill();

                    ctx.strokeStyle = isOverdrive ? 'rgba(254, 228, 64, 0.45)' : 'rgba(255, 30, 86, 0.34)';
                    ctx.lineWidth = 1;
                    ctx.setLineDash([5, 6]);
                    ctx.beginPath();
                    ctx.moveTo(ax + 14, ay);
                    ctx.lineTo(
                        ax + 14 + Math.cos(att.scanAngleRad - spreadRad * 0.5) * coneLen,
                        ay + Math.sin(att.scanAngleRad - spreadRad * 0.5) * coneLen
                    );
                    ctx.moveTo(ax + 14, ay);
                    ctx.lineTo(
                        ax + 14 + Math.cos(att.scanAngleRad + spreadRad * 0.5) * coneLen,
                        ay + Math.sin(att.scanAngleRad + spreadRad * 0.5) * coneLen
                    );
                    ctx.stroke();
                    ctx.setLineDash([]);
                }

                if (isOverdrive && wall1 && Math.random() < 0.7) {
                    const wx = normToPxX(wall1.xNorm);
                    const ty = normToPxY(0.1 + Math.random() * 0.8);
                    ctx.strokeStyle = '#fee440';
                    ctx.shadowColor = '#fee440';
                    ctx.shadowBlur = 10;
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    ctx.moveTo(ax + 18, ay);
                    ctx.lineTo((ax + wx) * 0.5, (ay + ty) * 0.5 + (Math.random() - 0.5) * 34);
                    ctx.lineTo(wx - 4, ty);
                    ctx.stroke();
                    ctx.shadowBlur = 0;
                }

                const primaryCol = isOverdrive ? '#fee440' : '#ff1e56';
                const barrelAng = isLocked
                    ? Math.atan2(normToPxY(locked[0].yNorm) - ay, Math.max(24, normToPxX(wall1.xNorm) - ax))
                    : att.scanAngleRad;

                ctx.save();
                ctx.translate(ax, ay);
                ctx.rotate(barrelAng);
                ctx.fillStyle = '#260918';
                ctx.strokeStyle = primaryCol;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.roundRect(4, -6.5, 22, 13, 3);
                ctx.fill();
                ctx.stroke();

                if (att.muzzleFlash > 0.05) {
                    ctx.fillStyle = `rgba(254, 228, 64, ${att.muzzleFlash})`;
                    ctx.shadowColor = '#fee440';
                    ctx.shadowBlur = 16;
                    ctx.beginPath();
                    ctx.arc(28, 0, 9 * att.muzzleFlash, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();

                const cdFrac = 1 - Math.max(0, Math.min(1, st.fireTimer / st.effectiveCooldown));
                ctx.strokeStyle = 'rgba(255, 30, 86, 0.2)';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(ax, ay, 25, 0, Math.PI * 2);
                ctx.stroke();

                ctx.strokeStyle = primaryCol;
                ctx.shadowColor = primaryCol;
                ctx.shadowBlur = 14;
                ctx.beginPath();
                ctx.arc(ax, ay, 25, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * cdFrac);
                ctx.stroke();

                ctx.fillStyle = '#170512';
                ctx.lineWidth = 2;
                ctx.beginPath();
                for (let i = 0; i < 6; i++) {
                    const a = (i * Math.PI) / 3 + st.elapsed * (isOverdrive ? 3.0 : 0.7);
                    const hx = ax + Math.cos(a) * 17;
                    const hy = ay + Math.sin(a) * 17;
                    if (i === 0) ctx.moveTo(hx, hy);
                    else ctx.lineTo(hx, hy);
                }
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = primaryCol;
                ctx.beginPath();
                ctx.arc(ax + 2, ay, 4.5, 0, Math.PI * 2);
                ctx.fill();

                ctx.shadowBlur = 0;
                ctx.font = '800 9.5px Orbitron, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(
                    isOverdrive ? 'FUZZ 3×' : isLocked ? 'LOCKED' : 'ARTEX AI',
                    ax,
                    ay + 40
                );
                ctx.restore();
            }

            function drawDefenders(st) {
                const blink = Math.sin(st.elapsed * 12) > 0;

                for (const d of st.defenders) {
                    const isAi = d.type === 'ai';
                    const isReturning = d.state === 'returning' || d.state === 'returning_burnout';
                    const isBurnout = d.state === 'burned_out' || d.state === 'returning_burnout';
                    const isHoveredForRecall = gameMode === 'playing' && pointer.hoveredDefender && pointer.hoveredDefender.id === d.id;
                    const px = normToPxX(d.xNorm);
                    const py = normToPxY(d.yNorm) + (d.state === 'idle' ? Math.sin(d.bobPhase) * 2.5 : 0);

                    ctx.save();
                    if (d.state === 'moving') {
                        const w = st.walls.find((wl) => wl.id === d.targetWallId);
                        const h = w ? w.holes.find((hl) => hl.id === d.targetHoleId) : null;
                        if (w && h) {
                            const destYNorm = getDefenderHoleTargetYNorm(st, d, h);
                            ctx.strokeStyle = isAi ? 'rgba(199, 125, 255, 0.35)' : 'rgba(57, 255, 20, 0.35)';
                            ctx.setLineDash([4, 5]);
                            ctx.lineWidth = 1.2;
                            ctx.beginPath();
                            ctx.moveTo(px, py);
                            ctx.lineTo(normToPxX(w.xNorm + 0.02), normToPxY(destYNorm));
                            ctx.stroke();
                            ctx.setLineDash([]);
                        }
                    } else if (isReturning) {
                        ctx.strokeStyle = isBurnout ? 'rgba(255, 30, 86, 0.4)' : 'rgba(255, 190, 11, 0.32)';
                        ctx.setLineDash([3, 5]);
                        ctx.lineWidth = 1.2;
                        ctx.beginPath();
                        ctx.moveTo(px, py);
                        ctx.lineTo(normToPxX(HOME_BASE_X_NORM), normToPxY(d.homeYNorm));
                        ctx.stroke();
                        ctx.setLineDash([]);
                    }

                    for (let i = 0; i < d.trail.length; i++) {
                        const pt = d.trail[i];
                        const frac = (i + 1) / d.trail.length;
                        ctx.fillStyle = isBurnout
                            ? `rgba(255, 30, 86, ${frac * 0.32})`
                            : isAi
                                ? `rgba(199, 125, 255, ${frac * 0.32})`
                                : `rgba(0, 245, 212, ${frac * 0.32})`;
                        ctx.beginPath();
                        ctx.arc(normToPxX(pt.xNorm), normToPxY(pt.yNorm), 4 * frac, 0, Math.PI * 2);
                        ctx.fill();
                    }

                    if (d.state === 'patching') {
                        const w = st.walls.find((wl) => wl.id === d.targetWallId);
                        const h = w ? w.holes.find((hl) => hl.id === d.targetHoleId) : null;
                        if (w && h) {
                            const holeCenterPxY = normToPxY(h.yNorm);
                            const beamTargetY = holeCenterPxY + (py - holeCenterPxY) * 0.35 + (Math.random() - 0.5) * 5;
                            const supervisedNow = isAi && isHoleActivelySupervised(st, h.id);
                            const beamCol = supervisedNow ? '#00f5d4' : isAi ? '#c77dff' : '#39ff14';
                            ctx.strokeStyle = beamCol;
                            ctx.shadowColor = beamCol;
                            ctx.shadowBlur = 12;
                            ctx.lineWidth = 2.5;
                            ctx.beginPath();
                            ctx.moveTo(px - 9, py);
                            ctx.lineTo(normToPxX(w.xNorm) + 3, beamTargetY);
                            ctx.stroke();
                            ctx.shadowBlur = 0;
                        }
                    }

                    ctx.globalAlpha = isReturning ? 0.68 : 1.0;

                    let unitCol;
                    if (isHoveredForRecall) {
                        unitCol = '#ffbe0b';
                    } else if (isAi) {
                        unitCol = (d.state === 'patching' && isHoleActivelySupervised(st, d.targetHoleId))
                            ? '#00f5d4'
                            : '#c77dff';
                    } else if (isBurnout) {
                        unitCol = blink ? '#ff1e56' : '#ff9f1c';
                    } else if (d.state === 'idle') {
                        unitCol = '#00f5d4';
                    } else {
                        unitCol = '#39ff14';
                    }

                    ctx.fillStyle = isAi ? '#1b092b' : isBurnout ? '#290712' : '#061c24';
                    ctx.strokeStyle = unitCol;
                    ctx.shadowColor = unitCol;
                    ctx.shadowBlur = isReturning ? 6 : 12;
                    ctx.lineWidth = isHoveredForRecall ? 2.6 : 2;

                    if (isAi) {
                        ctx.beginPath();
                        ctx.roundRect(px - 9.5, py - 9.5, 19, 19, 4);
                        ctx.fill();
                        ctx.stroke();
                    } else {
                        ctx.beginPath();
                        ctx.arc(px, py, 10.5, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.stroke();
                    }

                    if (isHoveredForRecall) {
                        ctx.shadowBlur = 0;
                        ctx.strokeStyle = '#ffbe0b';
                        ctx.setLineDash([3, 3]);
                        ctx.lineWidth = 1.6;
                        ctx.beginPath();
                        ctx.arc(px, py, 16, 0, Math.PI * 2);
                        ctx.stroke();
                        ctx.setLineDash([]);

                        ctx.font = '800 8px Orbitron, sans-serif';
                        ctx.fillStyle = '#ffbe0b';
                        ctx.textAlign = 'center';
                        ctx.fillText('× RECALL', px, py - 19);
                    }

                    if (d.state === 'patching' && d.patchProgress > 0) {
                        ctx.shadowBlur = 0;
                        ctx.strokeStyle = isAi ? '#fee440' : '#00f5d4';
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.arc(
                            px,
                            py,
                            13.5,
                            -Math.PI * 0.5,
                            -Math.PI * 0.5 + Math.PI * 2 * Math.min(1, d.patchProgress)
                        );
                        ctx.stroke();
                    }

                    ctx.shadowBlur = 0;
                    ctx.font = '800 8.5px Orbitron, sans-serif';
                    ctx.fillStyle = '#ffffff';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(isAi ? 'AI' : 'H', px, py + 0.5);

                    if (!isAi) {
                        ctx.globalAlpha = 1.0;
                        const barW = 24;
                        const barH = 4;
                        const bx = px - barW * 0.5;
                        const by = py + 14;
                        const hpFrac = Math.max(0, Math.min(1, d.hp / d.maxHp));
                        const hpCol = isBurnout
                            ? '#ff1e56'
                            : hpFrac > 0.5
                                ? '#39ff14'
                                : hpFrac > 0.2
                                    ? '#ffbe0b'
                                    : '#ff1e56';

                        ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
                        ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
                        ctx.fillStyle = hpCol;
                        ctx.fillRect(bx, by, barW * hpFrac, barH);

                        if (isBurnout) {
                            ctx.font = '800 8px Orbitron, sans-serif';
                            ctx.fillStyle = '#ff6b95';
                            ctx.fillText('BURN', px, py - 15);
                        }
                    }

                    ctx.restore();
                }
            }

            /**
             * Renders projectiles and their trails strictly clamped inside `r.top` and `r.bottom`.
             */
            function drawBalls(st, r) {
                const radius = getBallRadiusPx();
                const minPxY = r.top + radius;
                const maxPxY = r.bottom - radius;

                for (const b of st.balls) {
                    const col = b.isFoothold ? '#ff6b00' : '#ff1e56';
                    const bx = normToPxX(b.xNorm);
                    const by = Math.max(minPxY, Math.min(maxPxY, normToPxY(b.yNorm)));

                    ctx.save();
                    for (let i = 0; i < b.trail.length; i++) {
                        const pt = b.trail[i];
                        const frac = (i + 1) / b.trail.length;
                        const tr = radius * frac * 0.85;
                        const ty = Math.max(r.top + tr, Math.min(r.bottom - tr, normToPxY(pt.yNorm)));
                        ctx.fillStyle = b.isFoothold
                            ? `rgba(255, 107, 0, ${frac * 0.45})`
                            : `rgba(255, 30, 86, ${frac * 0.48})`;
                        ctx.beginPath();
                        ctx.arc(normToPxX(pt.xNorm), ty, tr, 0, Math.PI * 2);
                        ctx.fill();
                    }

                    ctx.fillStyle = '#ffffff';
                    ctx.shadowColor = col;
                    ctx.shadowBlur = 14;
                    ctx.beginPath();
                    ctx.arc(bx, by, b.isFoothold ? radius * 0.88 : radius, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.strokeStyle = col;
                    ctx.lineWidth = 2;
                    ctx.stroke();
                    ctx.restore();
                }
            }

            function drawEffects(st) {
                for (const beam of st.reaBeams) {
                    ctx.save();
                    ctx.strokeStyle = `rgba(199, 125, 255, ${beam.life})`;
                    ctx.shadowColor = '#c77dff';
                    ctx.shadowBlur = 18;
                    ctx.lineWidth = 3.5 * beam.life + 1;
                    ctx.beginPath();
                    ctx.moveTo(normToPxX(beam.x1Norm), normToPxY(beam.y1Norm));
                    ctx.lineTo(normToPxX(beam.x2Norm), normToPxY(beam.y2Norm));
                    ctx.stroke();
                    ctx.restore();
                }

                for (const ring of st.rings) {
                    const alpha = Math.max(0, ring.life / ring.maxLife);
                    const rad = 4 + (ring.maxRadiusPx - 4) * (1 - alpha);
                    ctx.save();
                    ctx.globalAlpha = alpha;
                    ctx.strokeStyle = ring.color;
                    ctx.lineWidth = 2.2;
                    ctx.beginPath();
                    ctx.arc(normToPxX(ring.xNorm), normToPxY(ring.yNorm), rad, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                }

                for (const p of st.particles) {
                    const alpha = Math.max(0, p.life / p.maxLife);
                    const px = normToPxX(p.xNorm);
                    const py = normToPxY(p.yNorm);
                    ctx.save();
                    ctx.globalAlpha = alpha;
                    ctx.fillStyle = p.color;
                    ctx.fillRect(px - p.size * 0.5, py - p.size * 0.5, p.size, p.size);
                    ctx.restore();
                }

                for (const ft of st.floatingTexts) {
                    const alpha = Math.max(0, ft.life / ft.maxLife);
                    ctx.save();
                    ctx.globalAlpha = alpha;
                    ctx.font = '800 11.5px Orbitron, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillStyle = ft.color;
                    ctx.shadowColor = '#000000';
                    ctx.shadowBlur = 5;
                    ctx.fillText(ft.text, normToPxX(ft.xNorm), normToPxY(ft.yNorm));
                    ctx.restore();
                }

                if (st.reaGlitchFlash > 0) {
                    ctx.save();
                    ctx.fillStyle = `rgba(199, 125, 255, ${st.reaGlitchFlash * 0.14})`;
                    ctx.fillRect(0, 0, canvasW, canvasH);
                    ctx.restore();
                }
            }
