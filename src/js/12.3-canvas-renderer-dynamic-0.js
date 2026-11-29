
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
