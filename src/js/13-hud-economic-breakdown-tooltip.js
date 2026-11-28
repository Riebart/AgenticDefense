            /* =========================================================================
             * 12. HUD, ECONOMIC BREAKDOWN TOOLTIP & INTERACTIVE ROSTER SYNCHRONIZATION
             * ========================================================================= */
            function syncHUD(forceRoster = false) {
                if (!state) return;
                const att = state.attacker;
                const econ = computeEconomicBreakdown(state);
                state.netIncome = econ.netIncome;

                hudMoney.textContent = `$${Math.floor(state.money).toLocaleString()}`;
                hudIncome.textContent = `+$${econ.netIncome.toFixed(1)}/s`;
                hudIncome.className = econ.netIncome <= MIN_NET_INCOME + 0.3
                    ? 'c-magenta'
                    : econ.netIncome < state.cfg.baseIncome * 0.65
                        ? 'c-amber'
                        : 'c-lime';

                // Live Economic Breakdown Popover Telemetry
                econBaseEl.textContent = `+$${econ.baseIncome.toFixed(2)}/s`;
                econWallsCntEl.textContent = `(${econ.extraWalls} extra)`;
                econUpkeepEl.textContent = `-$${econ.upkeep.toFixed(2)}/s`;
                econHolesCntEl.textContent = `(${econ.unpatchedHoles} open)`;
                econDrainEl.textContent = `-$${econ.holeDrain.toFixed(2)}/s`;
                econFloorBadgeEl.classList.toggle('active', econ.floorClamped);
                econNetEl.textContent = `+$${econ.netIncome.toFixed(2)}/s`;
                econNetEl.className = econ.floorClamped
                    ? 'c-magenta'
                    : econ.netIncome < econ.baseIncome * 0.65
                        ? 'c-amber'
                        : 'c-cyan';

                hudTime.textContent = formatTime(state.elapsed);
                hudBlocked.textContent = state.shotsBlocked.toLocaleString();
                hudSaves.textContent = `${state.manualSaves}⚡`;
                hudPatched.textContent = `${state.humanPatched} / ${state.aiPatched}`;

                const locks = att.lockedHoleIds.length;
                if (att.status === 'OVERDRIVE') {
                    hudStatusPill.textContent = 'OVERDRIVE 3×';
                    hudStatusPill.className = 'status-pill overdrive';
                } else if (att.status === 'LOCKED') {
                    hudStatusPill.textContent = `LOCKED (${locks}) 1/3`;
                    hudStatusPill.className = 'status-pill locked';
                } else {
                    hudStatusPill.textContent = 'SCANNING';
                    hudStatusPill.className = 'status-pill';
                }

                const shownSpread = att.status === 'LOCKED' ? Math.round(att.spreadDeg / 3) : Math.round(att.spreadDeg);
                hudPellets.textContent = String(att.pellets);
                hudSpread.textContent = `${shownSpread}°`;
                hudLocks.textContent = `${locks}/${att.maxTargets}`;
                hudCd.textContent = `${state.effectiveCooldown.toFixed(2)}s`;

                hudUpgTimer.textContent = `${Math.max(0, state.upgradeTimer).toFixed(1)}s`;
                barUpgrade.style.width = `${Math.max(0, Math.min(100, (1 - state.upgradeTimer / state.cfg.upgradeCadence) * 100))}%`;

                lblHoleMeter.textContent = att.status === 'OVERDRIVE' ? 'FUZZ 3×' : 'NEW HOLE';
                hudHoleTimer.textContent = `${Math.max(0, state.holeTimer).toFixed(1)}s`;
                barHole.style.width = `${Math.max(0, Math.min(100, (1 - state.holeTimer / state.cfg.holeCadence) * 100))}%`;

                const reaPct = Math.round(att.reaCharge);
                hudReaPct.textContent = `${reaPct}%`;
                barRea.style.width = `${Math.max(0, Math.min(100, reaPct))}%`;

                hudCveTimer.textContent = `${Math.max(0, state.cveTimer).toFixed(1)}s`;
                barCve.style.width = `${Math.max(0, Math.min(100, (1 - state.cveTimer / state.cfg.cveCadence) * 100))}%`;

                const humans = state.defenders.filter((d) => d.type === 'human');
                const humansIdle = humans.filter((d) => d.state === 'idle').length;
                const ais = state.defenders.filter((d) => d.type === 'ai');
                const aisIdle = ais.filter((d) => d.state === 'idle').length;
                hudHReady.textContent = `${humansIdle}/${humans.length}`;
                hudAReady.textContent = `${aisIdle}/${ais.length}`;

                const playing = gameMode === 'playing';
                const hOffer = purchaseOffer(state, 'human');
                costHumanEl.textContent = `$${hOffer.price.toLocaleString()}`;
                btnBuyHuman.disabled = !playing || !hOffer.affordable;

                const aOffer = purchaseOffer(state, 'ai');
                costAiEl.textContent = `$${aOffer.price.toLocaleString()}`;
                btnBuyAi.disabled = !playing || !aOffer.affordable;

                const wOffer = purchaseOffer(state, 'wall');
                if (wOffer.capped) {
                    costWallEl.textContent = 'MAX';
                    multWallEl.textContent = `(${MAX_WALLS})`;
                    btnBuyWall.disabled = true;
                } else {
                    const wPrice = getNextWallPrice(state);
                    const nextMult = getWallFactor(state.walls.length);
                    costWallEl.textContent = `$${wPrice.toLocaleString()}`;
                    multWallEl.textContent = `(${nextMult.toFixed(2).replace(/\.00$/, '')}×)`;
                    btnBuyWall.disabled = !playing || state.money < wPrice;
                }

                if (forceRoster || rosterDirty) {
                    rosterDirty = false;
                    renderRosterStrip(state);
                }
            }

            /**
             * Renders interactive roster pills. Units that are `'moving'` or `'patching'`
             * include a visible `×` recall badge and can be clicked/tapped to immediately recall them.
             */
            function renderRosterStrip(st) {
                const champ = getPaddleChampionHuman(st);
                let html = '<span class="roster-label">ROSTER:</span>';

                for (const d of st.defenders) {
                    const isAi = d.type === 'ai';
                    const isBurn = d.state === 'burned_out' || d.state === 'returning_burnout';
                    const isChamp = champ && champ.id === d.id;
                    const isRecallable = d.state === 'moving' || d.state === 'patching';

                    let stateTxt = 'IDLE';
                    let dotCls = '';
                    if (d.state === 'moving') {
                        stateTxt = 'EN ROUTE';
                        dotCls = 'moving';
                    } else if (d.state === 'patching') {
                        stateTxt = `WELD ${Math.round(d.patchProgress * 100)}%`;
                        dotCls = 'patching';
                    } else if (d.state === 'returning') {
                        stateTxt = 'RTB';
                        dotCls = 'returning';
                    } else if (isBurn) {
                        stateTxt = 'BURNOUT';
                        dotCls = 'burnout';
                    }

                    let extra = '';
                    if (!isAi) {
                        extra = ` ${Math.round(d.hp)}%${isChamp ? ' ⚡' : ''}`;
                    }

                    const pillClasses = ['roster-pill'];
                    if (isAi) pillClasses.push('ai');
                    if (isBurn) pillClasses.push('burnout');
                    if (isChamp) pillClasses.push('shield-champ');
                    if (isRecallable) pillClasses.push('recallable');

                    const recallAttrs = isRecallable
                        ? ` data-recall-id="${d.id}" role="button" tabindex="0" title="Click or tap to recall ${d.label} (no refund)"`
                        : '';
                    const recallBadge = isRecallable
                        ? '<span class="recall-x" aria-hidden="true">×</span>'
                        : '';

                    html += `<span class="${pillClasses.join(' ')}"${recallAttrs}><span class="roster-dot ${dotCls}"></span>${d.label}: ${stateTxt}${extra}${recallBadge}</span>`;
                }
                rosterStrip.innerHTML = html;
            }
