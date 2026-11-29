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
