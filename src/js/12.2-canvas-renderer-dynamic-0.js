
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
