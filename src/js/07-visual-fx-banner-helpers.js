            /* =========================================================================
             * 6. VISUAL FX & BANNER HELPERS
             * ========================================================================= */
            function triggerAlert(text, tone = 'magenta') {
                alertBanner.textContent = text;
                alertBanner.className = 'visible';
                if (tone === 'cyan') alertBanner.classList.add('cyan');
                else if (tone === 'amber') alertBanner.classList.add('amber');
                else if (tone === 'violet') alertBanner.classList.add('violet');
                alertTimer = 2.4;
            }

            function spawnParticlesNorm(st, xNorm, yNorm, color, count = 12, minSpdPx = 45, maxSpdPx = 175) {
                const r = getArenaRect();
                for (let i = 0; i < count; i++) {
                    const ang = Math.random() * Math.PI * 2;
                    const spd = minSpdPx + Math.random() * (maxSpdPx - minSpdPx);
                    st.particles.push({
                        xNorm,
                        yNorm,
                        vxNorm: (Math.cos(ang) * spd) / Math.max(1, r.width),
                        vyNorm: (Math.sin(ang) * spd) / Math.max(1, r.height),
                        life: 0.25 + Math.random() * 0.35,
                        maxLife: 0.6,
                        size: 1.8 + Math.random() * 2.4,
                        color
                    });
                }
            }

            function spawnRingNorm(st, xNorm, yNorm, color, maxRadiusPx = 42, duration = 0.45) {
                st.rings.push({
                    xNorm,
                    yNorm,
                    color,
                    maxRadiusPx,
                    life: duration,
                    maxLife: duration
                });
            }

            function addFloatingTextNorm(st, xNorm, yNorm, text, color = '#fee440') {
                st.floatingTexts.push({
                    xNorm,
                    yNorm,
                    text,
                    color,
                    life: 1.15,
                    maxLife: 1.15
                });
            }
