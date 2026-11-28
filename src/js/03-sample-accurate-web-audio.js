            /* =========================================================================
             * 2. SAMPLE-ACCURATE WEB AUDIO SYNTHESIZER (Distinct Human, AI & Synergy)
             * ========================================================================= */
            class RetroAudio {
                constructor() {
                    this.ctx = null;
                    this.enabled = true;
                    this.noiseBuf = null;
                }

                ensure() {
                    if (!this.enabled) return null;
                    if (!this.ctx) {
                        const AudioCtx = window.AudioContext || window.webkitAudioContext;
                        if (!AudioCtx) return null;
                        this.ctx = new AudioCtx();
                        const len = this.ctx.sampleRate;
                        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
                        const ch = this.noiseBuf.getChannelData(0);
                        for (let i = 0; i < len; i++) {
                            ch[i] = Math.random() * 2 - 1;
                        }
                    }
                    if (this.ctx.state === 'suspended') {
                        this.ctx.resume().catch(() => { });
                    }
                    return this.ctx;
                }

                toggle() {
                    this.enabled = !this.enabled;
                    if (this.enabled) {
                        this.ensure();
                        this.playNote(660, 880, 0.07, 'sine', 0.07, 0);
                    }
                    return this.enabled;
                }

                playNote(startFreq, endFreq, duration, type = 'square', gainVal = 0.08, delay = 0) {
                    const ctx = this.ensure();
                    if (!ctx) return;
                    try {
                        const t0 = ctx.currentTime + delay;
                        const osc = ctx.createOscillator();
                        const g = ctx.createGain();
                        osc.type = type;
                        osc.frequency.setValueAtTime(Math.max(20, startFreq), t0);
                        if (endFreq !== startFreq) {
                            osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
                        }
                        g.gain.setValueAtTime(gainVal, t0);
                        g.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);
                        osc.connect(g);
                        g.connect(ctx.destination);
                        osc.start(t0);
                        osc.stop(t0 + duration + 0.005);
                    } catch (_) { }
                }

                playNoise(duration, filterType, freq, gainVal = 0.08, delay = 0) {
                    const ctx = this.ensure();
                    if (!ctx || !this.noiseBuf) return;
                    try {
                        const t0 = ctx.currentTime + delay;
                        const src = ctx.createBufferSource();
                        src.buffer = this.noiseBuf;
                        const flt = ctx.createBiquadFilter();
                        flt.type = filterType;
                        flt.frequency.setValueAtTime(freq, t0);
                        const g = ctx.createGain();
                        g.gain.setValueAtTime(gainVal, t0);
                        g.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);
                        src.connect(flt);
                        flt.connect(g);
                        g.connect(ctx.destination);
                        src.start(t0, 0, duration);
                    } catch (_) { }
                }

                // --- Attacker & World SFX ---
                playShotgun(pellets = 1, isBurst = false) {
                    const pitch = (isBurst ? 330 : 250) + Math.min(pellets * 10, 110);
                    this.playNote(pitch, 50, 0.13, isBurst ? 'square' : 'sawtooth', 0.09, 0);
                    this.playNoise(0.065, 'bandpass', isBurst ? 1450 : 980, 0.075, 0);
                }

                playBlock() {
                    this.playNote(240 + Math.random() * 80, 75, 0.055, 'triangle', 0.05, 0);
                }

                playPassThrough() {
                    this.playNote(520, 1280, 0.075, 'square', 0.065, 0);
                }

                playLockOn() {
                    this.playNote(860, 860, 0.05, 'square', 0.08, 0);
                    this.playNote(1320, 1320, 0.06, 'square', 0.08, 0.055);
                }

                playFoothold() {
                    this.playNote(220, 330, 0.07, 'sawtooth', 0.08, 0);
                    this.playNote(330, 520, 0.09, 'sawtooth', 0.08, 0.055);
                }

                playReaPort() {
                    const freqs = [1080, 310, 1440, 260, 960];
                    freqs.forEach((f, idx) => this.playNote(f, f * 0.9, 0.045, 'sawtooth', 0.09, idx * 0.04));
                }

                // --- HUMAN ENGINEER DISTINCT SFX (Warm Analog Torch / Radio) ---
                playHumanDispatch() {
                    this.playNote(440, 554.37, 0.055, 'triangle', 0.085, 0);
                    this.playNote(659.25, 659.25, 0.065, 'triangle', 0.085, 0.05);
                }

                playHumanWeldTick(progress = 0) {
                    const humFreq = 175 + progress * 155;
                    this.playNote(humFreq, humFreq * 1.06, 0.09, 'triangle', 0.042, 0);
                    this.playNoise(0.065, 'bandpass', 620 + progress * 380, 0.048, 0);
                }

                playHumanPatchClean() {
                    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
                        this.playNote(f, f, 0.115, 'triangle', 0.09, i * 0.045);
                    });
                }

                playHumanBurnout() {
                    this.playNote(340, 68, 0.34, 'sawtooth', 0.11, 0);
                    this.playNote(240, 52, 0.30, 'triangle', 0.09, 0.06);
                    this.playNoise(0.22, 'lowpass', 720, 0.085, 0);
                }

                playHumanRecovered() {
                    this.playNote(523.25, 783.99, 0.09, 'sine', 0.065, 0);
                }

                // --- AI DEFENDER BOT DISTINCT SFX (Crisp Synthetic Data / Neural Stream) ---
                playAiDispatch() {
                    this.playNote(1046.5, 1567.98, 0.045, 'sine', 0.075, 0);
                    this.playNote(1567.98, 2093.0, 0.045, 'square', 0.045, 0.04);
                }

                playAiWeldTick(progress = 0) {
                    const scale = [987.77, 1174.66, 1318.51, 1567.98, 1975.53, 2349.32];
                    const f1 = scale[Math.floor(Math.random() * scale.length)];
                    const f2 = f1 * (progress > 0.5 ? 1.25 : 1.12);
                    this.playNote(f1, f2, 0.042, 'sine', 0.05, 0);
                    this.playNote(f2, f1, 0.028, 'square', 0.024, 0.025);
                }

                playAiPatchClean() {
                    [659.25, 987.77, 1318.51, 1975.53].forEach((f, i) => {
                        this.playNote(f, f * 1.02, 0.095, 'sine', 0.08, i * 0.032);
                    });
                }

                playAiPartial() {
                    this.playNote(880, 622.25, 0.07, 'square', 0.055, 0);
                    this.playNote(622.25, 523.25, 0.085, 'triangle', 0.075, 0.065);
                }

                playAiRegression() {
                    this.playNote(215, 92, 0.14, 'sawtooth', 0.11, 0);
                    this.playNote(165, 72, 0.16, 'square', 0.10, 0.095);
                }

                // --- HUMAN + AI SYNERGY SUPERVISION SFX ---
                playSupervisedClean() {
                    [523.25, 659.25, 987.77, 1318.51, 1567.98].forEach((f, i) => {
                        this.playNote(f, f * 1.01, 0.11, i % 2 === 0 ? 'triangle' : 'sine', 0.085, i * 0.035);
                    });
                }

                playSupervisedPartial() {
                    this.playNote(659.25, 783.99, 0.07, 'triangle', 0.075, 0);
                    this.playNote(987.77, 1174.66, 0.09, 'sine', 0.08, 0.055);
                }

                playEscrowRefund() {
                    this.playNote(880, 1318.51, 0.065, 'sine', 0.06, 0);
                }

                // --- ARKANOID PADDLE INTERCEPT SFX ---
                playPaddleIntercept() {
                    this.playNote(920, 240, 0.16, 'square', 0.11, 0);
                    this.playNote(180, 58, 0.22, 'sawtooth', 0.12, 0);
                    this.playNoise(0.11, 'bandpass', 1350, 0.095, 0);
                    this.playNote(640, 190, 0.20, 'sine', 0.075, 0.06);
                }

                // --- UI & Event SFX ---
                playQueue() {
                    this.playNote(580, 740, 0.055, 'sine', 0.065, 0);
                }

                playCancel() {
                    this.playNote(620, 340, 0.08, 'triangle', 0.075, 0);
                }

                playBuy() {
                    this.playNote(587.33, 587.33, 0.08, 'sine', 0.09, 0);
                    this.playNote(880, 880, 0.12, 'sine', 0.095, 0.06);
                }

                playUpgrade() {
                    this.playNote(392, 587, 0.09, 'sawtooth', 0.08, 0);
                    this.playNote(493, 784, 0.12, 'sawtooth', 0.08, 0.08);
                }

                playNewHole() {
                    this.playNote(260, 125, 0.14, 'sawtooth', 0.08, 0);
                }

                playCveAlarm() {
                    [0, 0.16, 0.32].forEach((d) => {
                        this.playNote(760, 490, 0.13, 'square', 0.09, d);
                    });
                }

                playError() {
                    this.playNote(145, 98, 0.1, 'sawtooth', 0.08, 0);
                }

                playCoreBreach() {
                    this.playNote(210, 28, 0.92, 'sawtooth', 0.2, 0);
                    this.playNoise(0.7, 'lowpass', 680, 0.2, 0);
                }
            }

            const audio = new RetroAudio();
