        (() => {
            'use strict';

            /* =========================================================================
             * 1. TUNABLE ATTRITION, PADDLE, ECONOMY & DIFFICULTY CONFIGURATION
             * ========================================================================= */
            const HUMAN_ATTRITION_CONFIG = {
                maxHp: 100.0,                  // Full stamina/health of a Human Engineer
                recoverRatePerSec: 18.0,       // Constant HP/s recovered while resting at Home Base (~5.5s 0->100%)
                weldDrainToRecoverRatio: 1 / 3,// Base weld drain rate = 1/3 of recovery rate (6.0 HP/s at 1.0x)
                burnoutUnlockHp: 100.0,        // Must recover to 100% HP at Base before exiting BURNOUT lockout

                // Scaled Weld Duration Parameters (scaled around 3.0s Human / 1.5s AI baseline)
                baseHoleSizeNorm: 0.10,        // Reference normalized hole size for a 3.0s weld
                minDurationMult: 0.60,         // Minimum weld time multiplier (1.8s Human / 0.9s AI)
                maxDurationMult: 2.20,         // Maximum weld time multiplier (6.6s Human / 3.3s AI)

                // Arkanoid Manual Intercept Paddle Parameters
                paddleMaxHeightNorm: 0.24,     // Max paddle height (24% of arena) when powered by a 100% HP idle Human
                paddleRetainHpFactor: 0.10,    // Intercepting by hand loses 90% of remaining HP (retains 10%)
                minPaddleUsableHp: 3.0         // Floor preventing Zeno's 100->10->1->0.1 loop; <3 HP triggers burnout
            };

            const DIFFICULTIES = {
                easy: {
                    key: 'easy',
                    label: 'EASY',
                    baseIncome: 15,
                    holeCadence: 24,
                    upgradeCadence: 18,
                    cveCadence: 75,
                    cdDecayRate: 0.0075,
                    holeGrowthNorm: 0.00075,
                    reaPassiveRate: 1.0,
                    reaBlockBonus: 2.2,
                    footholdHits: 3,
                    weldDrainScale: 0.75         // Scales Human weld HP drain rate by difficulty (4.5 HP/s)
                },
                medium: {
                    key: 'medium',
                    label: 'MEDIUM',
                    baseIncome: 10,
                    holeCadence: 18,
                    upgradeCadence: 15,
                    cveCadence: 60,
                    cdDecayRate: 0.01,
                    holeGrowthNorm: 0.00125,
                    reaPassiveRate: 1.5,
                    reaBlockBonus: 3.0,
                    footholdHits: 2,
                    weldDrainScale: 1.00         // Baseline 1/3 recovery ratio (6.0 HP/s)
                },
                hard: {
                    key: 'hard',
                    label: 'HARD',
                    baseIncome: 7,
                    holeCadence: 14,
                    upgradeCadence: 12,
                    cveCadence: 45,
                    cdDecayRate: 0.0125,
                    holeGrowthNorm: 0.00185,
                    reaPassiveRate: 2.1,
                    reaBlockBonus: 3.8,
                    footholdHits: 2,
                    weldDrainScale: 1.35         // High-pressure weld fatigue (8.1 HP/s)
                }
            };

            // Economy & Entity Scaling Constants
            const STARTING_MONEY = 50;
            const FIRST_WALL_COST = 100;
            const WALL_PRICE_SCALE = 1.75;
            const WALL_PATCH_MULT = 1.5;
            const MAX_WALLS = 8;

            const FIRST_HUMAN_COST = 50;
            const HUMAN_PRICE_SCALE = 4.0;   // Steep Human specialist hiring curve
            const FIRST_AI_COST = 25;
            const AI_PRICE_SCALE = 1.2;      // Gentle AI Bot swarm scaling curve
            const AI_FIX_COST_MULT = 0.15;   // AI Bot breach fix cost = 0.15x Human baseline

            const HUMAN_BASE_PATCH_TIME = 3.0;
            const AI_BASE_PATCH_TIME = 1.5;

            const WALL_UPKEEP_PER_EXTRA = 1.5;
            const HOLE_DRAIN_PER_OPEN = 0.45;
            const MIN_NET_INCOME = 2.0;

            // Normalized [0, 1] Arena Geometry Invariants
            const ATTACKER_X_NORM = 0.058;
            const WALL_MIN_X_NORM = 0.21;
            const WALL_MAX_X_NORM = 0.765;
            const HOME_BASE_X_NORM = 0.872;
            const PADDLE_X_NORM = 0.916;
            const CORE_X_NORM = 0.952;

            const ARENA_EDGE_MARGIN_NORM = 0.05;
            const HOLE_NEIGHBOR_GAP_NORM = 0.026;
            const MIN_HOLE_NORM = 0.042;
            const SPAWN_MIN_HOLE_NORM = 0.072;
            const SPAWN_MAX_HOLE_NORM = 0.145;
            const MAX_HOLE_NORM = 0.26;
            const WORKER_FAN_SPACING_NORM = 0.018; // Vertical fan-out spacing for co-working units on one hole

            // Touch Long-Press & Direct Sprite Hit Constants
            const TOUCH_LONG_PRESS_MS = 380;
            const TOUCH_MOVE_CANCEL_PX = 12;
            const DEFENDER_SPRITE_HIT_PX = 24;

            // Attacker Combat Constants
            const INITIAL_COOLDOWN = 3.0;
            const MIN_COOLDOWN = 0.24;
            const BURST_RATE_MULT = 1.4;
            const INITIAL_SPREAD_DEG = 90;
            const MIN_SPREAD_DEG = 10;
            const MAX_CONCURRENT_TARGETS = 4;
            const FOOTHOLD_FIRE_INTERVAL = 2.1;
            const CVE_WARNING_LEAD = 3.0;

            // Audio pulse intervals during active repairs
            const HUMAN_WELD_SFX_INTERVAL = 0.125;
            const AI_WELD_SFX_INTERVAL = 0.075;

            const CVE_WAVE_NAMES = [
                'CVE-2026 ZERO-DAY',
                'SUPPLY CHAIN BACKDOOR',
                'KERNEL HEAP OVERFLOW',
                'AUTH BYPASS DISCLOSURE'
            ];

            const DISPATCH_MODES = ['human_first', 'human_only', 'ai_only', 'nearest'];
            const STORAGE_PREFIX = 'ai_hacker_defender_definitive_v2_best_';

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

            /* =========================================================================
             * 3. DOM ELEMENT CACHE
             * ========================================================================= */
            const canvas = document.getElementById('gameCanvas');
            const ctx = canvas.getContext('2d');
            const stageEl = document.getElementById('stage');

            const hudDiff = document.getElementById('hud-diff');
            const chipBudget = document.getElementById('chip-budget');
            const hudMoney = document.getElementById('hud-money');
            const hudIncome = document.getElementById('hud-income');
            const econBaseEl = document.getElementById('econ-base');
            const econWallsCntEl = document.getElementById('econ-walls-cnt');
            const econUpkeepEl = document.getElementById('econ-upkeep');
            const econHolesCntEl = document.getElementById('econ-holes-cnt');
            const econDrainEl = document.getElementById('econ-drain');
            const econFloorBadgeEl = document.getElementById('econ-floor-badge');
            const econNetEl = document.getElementById('econ-net');

            const hudTime = document.getElementById('hud-time');
            const hudBlocked = document.getElementById('hud-blocked');
            const hudSaves = document.getElementById('hud-saves');
            const hudPatched = document.getElementById('hud-patched');

            const hudStatusPill = document.getElementById('hud-status-pill');
            const hudPellets = document.getElementById('hud-pellets');
            const hudSpread = document.getElementById('hud-spread');
            const hudLocks = document.getElementById('hud-locks');
            const hudCd = document.getElementById('hud-cd');

            const hudUpgTimer = document.getElementById('hud-upg-timer');
            const lblHoleMeter = document.getElementById('lbl-hole-meter');
            const hudHoleTimer = document.getElementById('hud-hole-timer');
            const hudReaPct = document.getElementById('hud-rea-pct');
            const hudCveTimer = document.getElementById('hud-cve-timer');

            const barUpgrade = document.getElementById('bar-upgrade');
            const barHole = document.getElementById('bar-hole');
            const barRea = document.getElementById('bar-rea');
            const barCve = document.getElementById('bar-cve');

            const alertBanner = document.getElementById('alert-banner');
            const cveBanner = document.getElementById('cve-banner');
            const rosterStrip = document.getElementById('roster-strip');

            const modeButtons = {
                human_first: document.getElementById('mode-auto'),
                human_only: document.getElementById('mode-human'),
                ai_only: document.getElementById('mode-ai'),
                nearest: document.getElementById('mode-nearest')
            };
            const btnRecallMode = document.getElementById('btn-recall-mode');
            const hudHReady = document.getElementById('hud-h-ready');
            const hudAReady = document.getElementById('hud-a-ready');

            const btnBuyHuman = document.getElementById('btn-buy-human');
            const btnBuyAi = document.getElementById('btn-buy-ai');
            const btnBuyWall = document.getElementById('btn-buy-wall');
            const costHumanEl = document.getElementById('cost-human');
            const costAiEl = document.getElementById('cost-ai');
            const costWallEl = document.getElementById('cost-wall');
            const multWallEl = document.getElementById('mult-wall');

            const btnSound = document.getElementById('btn-sound');
            const lblSound = document.getElementById('lbl-sound');
            const btnPause = document.getElementById('btn-pause');
            const lblPause = document.getElementById('lbl-pause');

            const modalStart = document.getElementById('modal-start');
            const modalPause = document.getElementById('modal-pause');
            const modalGameOver = document.getElementById('modal-gameover');
            const diffCards = Array.from(document.querySelectorAll('.diff-card'));

            const btnStart = document.getElementById('btn-start');
            const btnResume = document.getElementById('btn-resume');
            const btnQuit = document.getElementById('btn-quit');
            const btnReplay = document.getElementById('btn-replay');
            const btnMenu = document.getElementById('btn-menu');

            const goSubtitle = document.getElementById('go-subtitle');
            const goTime = document.getElementById('go-time');
            const goRecord = document.getElementById('go-record');
            const goBest = document.getElementById('go-best');
            const goBlocked = document.getElementById('go-blocked');
            const goSaves = document.getElementById('go-saves');
            const goPatched = document.getElementById('go-patched');
            const goBurnouts = document.getElementById('go-burnouts');
            const goRegressions = document.getElementById('go-regressions');
            const goWaves = document.getElementById('go-waves');
            const goPeak = document.getElementById('go-peak');

            /* =========================================================================
             * 4. ARENA PIXEL METRICS & CONVERSION HELPERS
             * ========================================================================= */
            let canvasW = 960;
            let canvasH = 540;
            let dpr = 1;

            const ARENA_TOP_PX = 38;
            const ARENA_BOT_PAD_PX = 14;

            function getArenaRect() {
                const top = ARENA_TOP_PX;
                const bottom = Math.max(top + 180, canvasH - ARENA_BOT_PAD_PX);
                return {
                    left: 0,
                    right: canvasW,
                    top,
                    bottom,
                    width: canvasW,
                    height: bottom - top
                };
            }

            function normToPxX(xNorm) {
                return xNorm * canvasW;
            }

            function normToPxY(yNorm) {
                const r = getArenaRect();
                return r.top + yNorm * r.height;
            }

            function pxToNormY(py) {
                const r = getArenaRect();
                return Math.max(0, Math.min(1, (py - r.top) / Math.max(1, r.height)));
            }

            function getBallRadiusPx() {
                return Math.max(4.2, Math.min(6, canvasH * 0.01));
            }

            function formatTime(sec) {
                const s = Math.max(0, sec);
                const mins = Math.floor(s / 60);
                const rem = s % 60;
                const whole = Math.floor(rem);
                const tenths = Math.floor((rem - whole) * 10);
                return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
            }

            function getBestTime(diffKey) {
                try {
                    const val = parseFloat(localStorage.getItem(STORAGE_PREFIX + diffKey));
                    return Number.isFinite(val) ? val : 0;
                } catch (_) {
                    return 0;
                }
            }

            function saveBestTime(diffKey, sec) {
                try {
                    const prev = getBestTime(diffKey);
                    if (sec > prev) {
                        localStorage.setItem(STORAGE_PREFIX + diffKey, sec.toFixed(2));
                        return { isNew: true, best: sec };
                    }
                    return { isNew: false, best: prev };
                } catch (_) {
                    return { isNew: false, best: sec };
                }
            }

            function refreshBestLabels() {
                ['easy', 'medium', 'hard'].forEach((k) => {
                    const el = document.getElementById(`best-${k}`);
                    const best = getBestTime(k);
                    if (el) el.textContent = best > 0 ? `BEST ${formatTime(best)}` : 'BEST --:--';
                });
            }

            function syncDiffBadge(diffKey) {
                const cfg = DIFFICULTIES[diffKey] || DIFFICULTIES.medium;
                hudDiff.textContent = cfg.label;
                hudDiff.className = 'diff-badge';
                if (diffKey === 'easy') hudDiff.classList.add('easy');
                else if (diffKey === 'hard') hudDiff.classList.add('hard');
            }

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
                const price = type === 'ai' ? getNextAiPrice(state) : getNextHumanPrice(state);
                if (state.money < price) {
                    audio.playError();
                    addFloatingTextNorm(state, 0.5, 0.9, `NEED $${price}`, '#ff1e56');
                    return;
                }

                state.money -= price;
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
                if (state.walls.length >= MAX_WALLS) {
                    audio.playError();
                    triggerAlert('MAXIMUM FIREWALL LAYERS REACHED', 'amber');
                    return;
                }
                const price = getNextWallPrice(state);
                if (state.money < price) {
                    audio.playError();
                    addFloatingTextNorm(state, 0.5, 0.9, `NEED $${price}`, '#ff1e56');
                    return;
                }

                state.money -= price;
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

            /* =========================================================================
             * 9. MULTIPLICATIVE CLOSURE, SUPERVISED SYNERGY & BURNOUT ABORT
             * ========================================================================= */
            function sealHoleCleanly(st, wall, hole, byType, isSupervised = false) {
                for (const ticket of hole.queueTickets) {
                    ticket.paidCost = 0;
                }
                hole.queueTickets.length = 0;

                for (const other of st.defenders) {
                    if (other.targetHoleId === hole.id) {
                        other.paidCost = 0;
                        other.patchProgress = 0;
                        other.patchDuration = 0;
                        if (other.state === 'moving' || other.state === 'patching') {
                            other.state = 'returning';
                        }
                        other.targetWallId = null;
                        other.targetHoleId = null;
                    }
                }

                if (hole.foothold) {
                    st.shellsCleared += 1;
                    spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#ff6b00', 14, 50, 170);
                }

                wall.holes = wall.holes.filter((h) => h.id !== hole.id);

                const lockIdx = st.attacker.lockedHoleIds.indexOf(hole.id);
                if (lockIdx !== -1) {
                    st.attacker.lockedHoleIds.splice(lockIdx, 1);
                    addFloatingTextNorm(st, ATTACKER_X_NORM + 0.03, st.attacker.yNorm - 0.06, 'LOCK LOST', '#00f5d4');
                }

                if (byType === 'human') {
                    st.humanPatched += 1;
                    audio.playHumanPatchClean();
                } else {
                    st.aiPatched += 1;
                    if (isSupervised) {
                        audio.playSupervisedClean();
                    } else {
                        audio.playAiPatchClean();
                    }
                }

                const fxCol = byType === 'ai' ? '#00f5d4' : '#39ff14';
                spawnRingNorm(st, wall.xNorm, hole.yNorm, fxCol, isSupervised ? 50 : 42, 0.45);
                spawnParticlesNorm(st, wall.xNorm, hole.yNorm, fxCol, isSupervised ? 24 : 18, 50, 185);
                if (isSupervised) {
                    spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#c77dff', 10, 45, 150);
                }

                const textMsg = isSupervised
                    ? 'SUPERVISED SEAL!'
                    : byType === 'ai'
                        ? 'AI CLEAN SEAL!'
                        : 'SEALED!';

                addFloatingTextNorm(st, wall.xNorm, hole.yNorm - 0.03, textMsg, fxCol);
                rosterDirty = true;
            }

            function triggerMidWeldBurnout(st, defender, wall, hole) {
                defender.hp = 0;
                st.humanBurnouts += 1;

                const wallIdx = st.walls.indexOf(wall);
                const remainingSize = Math.max(
                    MIN_HOLE_NORM * 0.75,
                    hole.logicalSizeNorm * (1 - defender.patchProgress)
                );
                hole.logicalSizeNorm = remainingSize;
                hole.cost = computeHoleCost(hole.logicalSizeNorm, wallIdx);

                defender.paidCost = 0;
                defender.patchProgress = 0;
                defender.patchDuration = 0;
                defender.state = 'returning_burnout';
                defender.targetWallId = null;
                defender.targetHoleId = null;
                rosterDirty = true;

                updateHoleLiveAperture(st, hole);

                audio.playHumanBurnout();
                st.screenShake = Math.max(st.screenShake, 5);
                spawnRingNorm(st, wall.xNorm, hole.yNorm, '#ffbe0b', 46, 0.5);
                spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#ff1e56', 18, 45, 165);
                addFloatingTextNorm(
                    st,
                    wall.xNorm,
                    hole.yNorm - 0.035,
                    `${defender.label} BURNED OUT!`,
                    '#ffbe0b'
                );
                triggerAlert(`${defender.label} BURNED OUT MID-WELD — RETURNING TO RECHARGE!`, 'amber');
            }

            function resolveCompletedWeld(st, defender, wall, hole) {
                const wallIdx = st.walls.indexOf(wall);
                let M = 0;
                let isSupervised = false;

                if (defender.type === 'ai') {
                    isSupervised = isHoleActivelySupervised(st, hole.id);
                    const roll = Math.random();
                    if (isSupervised) {
                        M = roll < 0.5 ? 0 : 0.5;
                    } else {
                        if (roll < 0.25) M = 0;
                        else if (roll < 0.75) M = 0.5;
                        else M = 1.4;
                    }
                }

                defender.paidCost = 0;
                defender.patchProgress = 0;
                defender.patchDuration = 0;
                defender.state = 'returning';
                defender.targetWallId = null;
                defender.targetHoleId = null;
                rosterDirty = true;

                if (M === 0) {
                    sealHoleCleanly(st, wall, hole, defender.type, isSupervised);
                    return;
                }

                if (M === 0.5) {
                    hole.logicalSizeNorm = Math.max(MIN_HOLE_NORM * 0.8, hole.logicalSizeNorm * 0.5);
                    hole.cost = computeHoleCost(hole.logicalSizeNorm, wallIdx);
                    updateHoleLiveAperture(st, hole);

                    if (isSupervised) {
                        audio.playSupervisedPartial();
                        spawnRingNorm(st, wall.xNorm, hole.yNorm, '#b5ff2b', 40, 0.42);
                        spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#39ff14', 12, 45, 145);
                        spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#fee440', 6, 35, 115);
                        addFloatingTextNorm(st, wall.xNorm, hole.yNorm - 0.03, 'REVIEWED -50%', '#b5ff2b');
                    } else {
                        audio.playAiPartial();
                        spawnRingNorm(st, wall.xNorm, hole.yNorm, '#fee440', 36, 0.4);
                        spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#fee440', 12, 40, 130);
                        addFloatingTextNorm(st, wall.xNorm, hole.yNorm - 0.03, 'AI PARTIAL ×0.5', '#fee440');
                    }
                } else {
                    const maxSafe = getMaxAllowedHoleSizeAt(wall, hole.yNorm, hole.id);
                    hole.logicalSizeNorm = Math.max(
                        hole.logicalSizeNorm,
                        Math.min(maxSafe, hole.logicalSizeNorm * 1.4)
                    );
                    hole.cost = computeHoleCost(hole.logicalSizeNorm, wallIdx);
                    hole.spawnFlash = 0.9;
                    st.aiRegressions += 1;
                    updateHoleLiveAperture(st, hole);

                    audio.playAiRegression();
                    st.screenShake = Math.max(st.screenShake, 5);
                    spawnRingNorm(st, wall.xNorm, hole.yNorm, '#ff1e56', 52, 0.55);
                    spawnParticlesNorm(st, wall.xNorm, hole.yNorm, '#ff1e56', 22, 55, 190);
                    addFloatingTextNorm(st, wall.xNorm, hole.yNorm - 0.035, 'AI REGRESSION ×1.4!', '#ff1e56');
                    triggerAlert('AI DEFENDER HALLUCINATED A +40% REGRESSION!', 'magenta');
                }
            }

            /* =========================================================================
             * 10. MAIN SIMULATION UPDATE
             * ========================================================================= */
            function update(rawDt) {
                const dt = Math.min(rawDt, 0.05);

                if (alertTimer > 0) {
                    alertTimer -= dt;
                    if (alertTimer <= 0) alertBanner.classList.remove('visible');
                }

                if (!state) return;

                if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - dt * 24);
                if (state.reaGlitchFlash > 0) state.reaGlitchFlash = Math.max(0, state.reaGlitchFlash - dt);
                if (state.paddleFlash > 0) state.paddleFlash = Math.max(0, state.paddleFlash - dt * 4.5);

                updateVisualEffects(state, dt);

                if (gameMode === 'breaching') {
                    state.breachTimer -= dt;
                    if (state.breachTimer <= 0) {
                        finalizeGameOver();
                    }
                    return;
                }

                if (gameMode !== 'playing') return;

                state.elapsed += dt;
                const att = state.attacker;

                // 1. Slide walls smoothly toward target X
                for (const wall of state.walls) {
                    wall.prevXNorm = wall.xNorm;
                    const diff = wall.targetXNorm - wall.xNorm;
                    if (Math.abs(diff) > 0.0002) {
                        const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 2.2);
                        wall.xNorm += step;
                    } else {
                        wall.xNorm = wall.targetXNorm;
                    }
                    if (wall.flash > 0) wall.flash = Math.max(0, wall.flash - dt * 2.0);
                }

                // 2. Economy
                const econ = computeEconomicBreakdown(state);
                state.netIncome = econ.netIncome;
                state.money += state.netIncome * dt;

                // 3. ARTEX Mode
                const wall1 = state.walls[0];
                const lockedHoles = getLockedWall1Holes(state);
                const wall1Sealed = Boolean(wall1 && wall1.holes.length === 0);

                if (wall1Sealed) {
                    att.status = 'OVERDRIVE';
                } else if (lockedHoles.length > 0) {
                    att.status = 'LOCKED';
                } else {
                    att.status = 'SCANNING';
                }

                // 4. Sweeping Radar Aim
                if (wall1) {
                    const ax = normToPxX(ATTACKER_X_NORM + 0.018);
                    const ay = normToPxY(att.yNorm);
                    const wx = normToPxX(wall1.xNorm);
                    const dx = Math.max(28, wx - ax);
                    const topAng = Math.atan2(normToPxY(0.07) - ay, dx);
                    const botAng = Math.atan2(normToPxY(0.93) - ay, dx);

                    att.scanPhase += dt * (wall1Sealed ? 2.5 : 1.15);
                    const frac = (Math.sin(att.scanPhase) + 1) * 0.5;
                    att.scanAngleRad = topAng + frac * (botAng - topAng);
                } else {
                    att.scanAngleRad = 0;
                }

                // 5. Fire Cooldown & Volley
                state.baseCooldown = Math.max(
                    MIN_COOLDOWN,
                    INITIAL_COOLDOWN * Math.pow(1 - state.cfg.cdDecayRate, state.elapsed)
                );
                state.effectiveCooldown = att.status === 'LOCKED'
                    ? Math.max(0.20, state.baseCooldown / BURST_RATE_MULT)
                    : state.baseCooldown;

                state.fireTimer -= dt;
                if (state.fireTimer <= 0) {
                    fireAttackerVolley(state);
                    state.fireTimer = state.effectiveCooldown;
                }
                if (att.recoil > 0) att.recoil = Math.max(0, att.recoil - dt * 5.5);
                if (att.muzzleFlash > 0) att.muzzleFlash = Math.max(0, att.muzzleFlash - dt * 8.5);

                // 6. Escalation Timers
                state.upgradeTimer -= dt;
                if (state.upgradeTimer <= 0) {
                    applyAttackerUpgrade(state);
                    state.upgradeTimer = state.cfg.upgradeCadence;
                }

                const fuzzMult = wall1Sealed ? 3.0 : 1.0;
                state.holeTimer -= dt * fuzzMult;
                if (state.holeTimer <= 0) {
                    if (state.walls.length > 0) {
                        const targetWall = wall1Sealed
                            ? state.walls[0]
                            : state.walls[Math.floor(Math.random() * state.walls.length)];
                        const res = spawnOrWidenHoleOnWall(state, targetWall);
                        if (res) {
                            targetWall.flash = 0.85;
                            audio.playNewHole();
                            const col = wall1Sealed ? '#ff1e56' : '#ffbe0b';
                            spawnRingNorm(state, targetWall.xNorm, res.hole.yNorm, col, 48, 0.5);
                            spawnParticlesNorm(state, targetWall.xNorm, res.hole.yNorm, col, 16, 45, 160);
                            addFloatingTextNorm(
                                state,
                                targetWall.xNorm,
                                res.hole.yNorm - 0.03,
                                wall1Sealed ? 'FUZZED BREACH!' : 'VULNERABILITY!',
                                col
                            );
                            if (wall1Sealed) {
                                triggerAlert('FUZZING OVERDRIVE PUNCHED THROUGH WALL 1!', 'amber');
                            }
                        }
                    }
                    state.holeTimer = state.cfg.holeCadence;
                }

                const reaRate = state.cfg.reaPassiveRate * (wall1Sealed ? 3.0 : 1.0);
                att.reaCharge = Math.min(100, att.reaCharge + reaRate * dt);
                if (att.reaCharge >= 100) {
                    triggerReaExploitPort(state);
                }

                state.cveTimer -= dt;
                if (state.cveTimer <= CVE_WARNING_LEAD && state.cveTimer > 0) {
                    if (!state.cveWarnActive) {
                        state.cveWarnActive = true;
                        state.cveWarnName = CVE_WAVE_NAMES[Math.floor(Math.random() * CVE_WAVE_NAMES.length)];
                        audio.playCveAlarm();
                    }
                    cveBanner.style.display = 'block';
                    cveBanner.textContent = `WARNING: ${state.cveWarnName} IN ${state.cveTimer.toFixed(1)}s`;
                } else if (state.cveTimer <= 0) {
                    triggerCveWave(state);
                    state.cveTimer = state.cfg.cveCadence;
                }

                // 7. Holes: Neighbor-Clamped Passive Growth (ONLY when zero units are patching) & Footholds
                for (let wi = 0; wi < state.walls.length; wi++) {
                    const wall = state.walls[wi];
                    for (const hole of wall.holes) {
                        if (hole.spawnFlash > 0) hole.spawnFlash = Math.max(0, hole.spawnFlash - dt * 1.6);

                        if (getHolePatchingDefenders(state, hole.id).length === 0) {
                            const cap = getMaxAllowedHoleSizeAt(wall, hole.yNorm, hole.id);
                            if (hole.logicalSizeNorm < cap) {
                                hole.logicalSizeNorm = Math.min(
                                    cap,
                                    hole.logicalSizeNorm + state.cfg.holeGrowthNorm * dt
                                );
                                hole.cost = computeHoleCost(hole.logicalSizeNorm, wi);
                            }
                        }

                        if (hole.foothold) {
                            hole.foothold.pulse += dt * 5.2;
                            hole.foothold.sweepPhase += dt * 1.5;
                            if (wi < state.walls.length - 1) {
                                hole.foothold.fireTimer -= dt;
                                if (hole.foothold.fireTimer <= 0) {
                                    fireFootholdProbe(state, wall, wi, hole);
                                    hole.foothold.fireTimer = Math.max(0.85, Math.min(FOOTHOLD_FIRE_INTERVAL, state.effectiveCooldown * 1.7));
                                }
                            }
                        }
                    }
                }

                // 8. Defenders: Recovery at Base, Positional Fan-Out, Independent Per-Unit Welds & Burnout
                const arena = getArenaRect();
                const baseSpeedPx = Math.max(265, arena.width * 0.30);
                const humanDrainPerSec = getHumanWeldDrainRate(state);
                const humanRecoverPerSec = HUMAN_ATTRITION_CONFIG.recoverRatePerSec;

                for (const def of state.defenders) {
                    def.bobPhase += dt * 4.2;
                    const unitSpeedPx = def.type === 'ai' ? baseSpeedPx * 1.22 : baseSpeedPx;

                    if (def.state === 'burned_out') {
                        def.xNorm += (HOME_BASE_X_NORM - def.xNorm) * Math.min(1, dt * 10);
                        def.yNorm += (def.homeYNorm - def.yNorm) * Math.min(1, dt * 10);
                        def.trail.length = 0;

                        def.hp = Math.min(def.maxHp, def.hp + humanRecoverPerSec * dt);
                        if (def.hp >= HUMAN_ATTRITION_CONFIG.burnoutUnlockHp) {
                            def.hp = def.maxHp;
                            def.state = 'idle';
                            rosterDirty = true;
                            audio.playHumanRecovered();
                            addFloatingTextNorm(state, def.xNorm - 0.02, def.yNorm - 0.03, `${def.label} RESTORED`, '#39ff14');
                            tryClaimQueuedJob(state, def);
                        }
                        continue;
                    }

                    if (def.state === 'idle') {
                        def.xNorm += (HOME_BASE_X_NORM - def.xNorm) * Math.min(1, dt * 10);
                        def.yNorm += (def.homeYNorm - def.yNorm) * Math.min(1, dt * 10);
                        def.trail.length = 0;

                        if (def.type === 'human' && def.hp < def.maxHp) {
                            def.hp = Math.min(def.maxHp, def.hp + humanRecoverPerSec * dt);
                        }

                        tryClaimQueuedJob(state, def);
                        continue;
                    }

                    if (def.state === 'returning' || def.state === 'returning_burnout') {
                        const isBurnoutTrip = def.state === 'returning_burnout';
                        const dxPx = (HOME_BASE_X_NORM - def.xNorm) * arena.width;
                        const dyPx = (def.homeYNorm - def.yNorm) * arena.height;
                        const distPx = Math.hypot(dxPx, dyPx);
                        const stepPx = unitSpeedPx * (isBurnoutTrip ? 0.92 : 1.05) * dt;

                        if (distPx <= stepPx + 2) {
                            def.xNorm = HOME_BASE_X_NORM;
                            def.yNorm = def.homeYNorm;
                            def.trail.length = 0;
                            rosterDirty = true;

                            if (isBurnoutTrip) {
                                def.state = 'burned_out';
                            } else {
                                def.state = 'idle';
                                tryClaimQueuedJob(state, def);
                            }
                        } else {
                            def.xNorm += ((dxPx / distPx) * stepPx) / Math.max(1, arena.width);
                            def.yNorm += ((dyPx / distPx) * stepPx) / Math.max(1, arena.height);
                            def.trail.push({ xNorm: def.xNorm, yNorm: def.yNorm });
                            if (def.trail.length > 8) def.trail.shift();
                        }
                        continue;
                    }

                    const wall = state.walls.find((w) => w.id === def.targetWallId);
                    const hole = wall ? wall.holes.find((h) => h.id === def.targetHoleId) : null;

                    if (!wall || !hole) {
                        def.paidCost = 0;
                        def.patchProgress = 0;
                        def.patchDuration = 0;
                        def.state = 'returning';
                        def.targetWallId = null;
                        def.targetHoleId = null;
                        rosterDirty = true;
                        continue;
                    }

                    const targetXNorm = wall.xNorm + 0.02;
                    const targetYNorm = getDefenderHoleTargetYNorm(state, def, hole);

                    if (def.state === 'moving') {
                        const dxPx = (targetXNorm - def.xNorm) * arena.width;
                        const dyPx = (targetYNorm - def.yNorm) * arena.height;
                        const distPx = Math.hypot(dxPx, dyPx);
                        const stepPx = unitSpeedPx * dt;

                        if (distPx <= stepPx + 2) {
                            def.xNorm = targetXNorm;
                            def.yNorm = targetYNorm;
                            def.state = 'patching';
                            def.patchProgress = 0;
                            def.patchDuration = computeScaledWeldDuration(hole.logicalSizeNorm, def.type);
                            def.weldSfxTimer = 0;
                            rosterDirty = true;
                        } else {
                            def.xNorm += ((dxPx / distPx) * stepPx) / Math.max(1, arena.width);
                            def.yNorm += ((dyPx / distPx) * stepPx) / Math.max(1, arena.height);
                            def.trail.push({ xNorm: def.xNorm, yNorm: def.yNorm });
                            if (def.trail.length > 8) def.trail.shift();
                        }
                    } else if (def.state === 'patching') {
                        def.xNorm = targetXNorm;
                        def.yNorm += (targetYNorm - def.yNorm) * Math.min(1, dt * 16);

                        def.weldSfxTimer -= dt;
                        if (def.weldSfxTimer <= 0) {
                            if (def.type === 'human') {
                                audio.playHumanWeldTick(def.patchProgress);
                                def.weldSfxTimer = HUMAN_WELD_SFX_INTERVAL;
                            } else {
                                audio.playAiWeldTick(def.patchProgress);
                                def.weldSfxTimer = AI_WELD_SFX_INTERVAL;
                            }
                        }

                        const weldDuration = Math.max(0.4, def.patchDuration || HUMAN_BASE_PATCH_TIME);

                        if (def.type === 'human') {
                            const hpNeededThisStep = humanDrainPerSec * dt;
                            if (def.hp <= hpNeededThisStep) {
                                const partialDt = def.hp / Math.max(0.001, humanDrainPerSec);
                                def.patchProgress = Math.min(0.98, def.patchProgress + partialDt / weldDuration);
                                triggerMidWeldBurnout(state, def, wall, hole);
                                continue;
                            }
                            def.hp -= hpNeededThisStep;
                        }

                        def.patchProgress = Math.min(1, def.patchProgress + dt / weldDuration);

                        if (Math.random() < 0.36) {
                            const sparkCol = def.type === 'ai' ? '#c77dff' : '#39ff14';
                            spawnParticlesNorm(state, wall.xNorm, def.yNorm, sparkCol, 1, 25, 85);
                        }

                        if (def.patchProgress >= 1) {
                            resolveCompletedWeld(state, def, wall, hole);
                        }
                    }
                }

                // Sync live collision & rendered aperture across all surviving holes
                for (const wall of state.walls) {
                    for (const hole of wall.holes) {
                        updateHoleLiveAperture(state, hole);
                    }
                }

                // 9. Balls: Top/Bottom Rail Ricochets, Swept Wall Collisions, Arkanoid Paddle & Core Breach
                const ballRadiusNormY = getBallRadiusPx() / Math.max(1, arena.height);
                const minY = ballRadiusNormY;
                const maxY = 1 - ballRadiusNormY;

                for (let i = state.balls.length - 1; i >= 0; i--) {
                    const b = state.balls[i];
                    b.prevXNorm = b.xNorm;
                    b.prevYNorm = b.yNorm;
                    b.xNorm += b.vxNorm * dt;
                    b.yNorm += b.vyNorm * dt;

                    // Clean Ceiling & Floor Ricochets off top/bottom neon arena rails
                    if (b.yNorm < minY) {
                        b.yNorm = Math.max(minY, Math.min(maxY, minY + (minY - b.yNorm)));
                        b.vyNorm = Math.abs(b.vyNorm);
                        spawnParticlesNorm(state, b.xNorm, minY, '#00bbf9', 3, 28, 95);
                    } else if (b.yNorm > maxY) {
                        b.yNorm = Math.max(minY, Math.min(maxY, maxY - (b.yNorm - maxY)));
                        b.vyNorm = -Math.abs(b.vyNorm);
                        spawnParticlesNorm(state, b.xNorm, maxY, '#00bbf9', 3, 28, 95);
                    }

                    b.trail.push({ xNorm: b.xNorm, yNorm: b.yNorm });
                    if (b.trail.length > 8) b.trail.shift();

                    // Horizontal out-of-bounds cleanup only
                    if (b.xNorm < -0.05 || b.xNorm > 1.05) {
                        state.balls.splice(i, 1);
                        continue;
                    }

                    let destroyed = false;
                    for (let wi = 0; wi < state.walls.length; wi++) {
                        const wall = state.walls[wi];
                        if (b.passedWallIds.has(wall.id)) continue;

                        const relPrev = b.prevXNorm - wall.prevXNorm;
                        const relCurr = b.xNorm - wall.xNorm;

                        if (relPrev <= 0 && relCurr >= 0) {
                            const denom = relCurr - relPrev;
                            const frac = denom > 0.000001 ? -relPrev / denom : 0;
                            const crossYNorm = b.prevYNorm + (b.yNorm - b.prevYNorm) * frac;

                            let breachedHole = null;
                            for (const hole of wall.holes) {
                                const half = hole.currentSizeNorm * 0.5;
                                if (half > 0.003 && Math.abs(crossYNorm - hole.yNorm) <= half) {
                                    breachedHole = hole;
                                    break;
                                }
                            }

                            if (breachedHole) {
                                b.passedWallIds.add(wall.id);
                                b.xNorm = wall.xNorm + 0.003;
                                b.yNorm = Math.max(minY, Math.min(maxY, crossYNorm));
                                breachedHole.breachHits += 1;

                                if (wi === 0) {
                                    registerWall1Lock(state, breachedHole);
                                }

                                if (
                                    wi < state.walls.length - 1 &&
                                    !breachedHole.foothold &&
                                    breachedHole.breachHits >= state.cfg.footholdHits
                                ) {
                                    breachedHole.foothold = {
                                        fireTimer: FOOTHOLD_FIRE_INTERVAL * 0.65,
                                        pulse: 0,
                                        sweepPhase: 0
                                    };
                                    audio.playFoothold();
                                    spawnRingNorm(state, wall.xNorm, breachedHole.yNorm, '#ff6b00', 48, 0.5);
                                    spawnParticlesNorm(state, wall.xNorm, breachedHole.yNorm, '#ff6b00', 16, 50, 160);
                                    addFloatingTextNorm(state, wall.xNorm, breachedHole.yNorm - 0.035, 'SHELL STAGED!', '#ff6b00');
                                    triggerAlert(`WEB SHELL FOOTHOLD STAGED ON WALL ${wi + 1}!`, 'amber');
                                }

                                redirectBallAfterBreach(state, b, wi);
                                audio.playPassThrough();
                                spawnRingNorm(state, wall.xNorm, crossYNorm, '#fee440', 24, 0.28);
                                spawnParticlesNorm(state, wall.xNorm, crossYNorm, '#ff1e56', 8, 40, 130);
                                break;
                            } else {
                                state.shotsBlocked += 1;
                                if (!b.isFoothold) {
                                    att.reaCharge = Math.min(100, att.reaCharge + state.cfg.reaBlockBonus);
                                }
                                audio.playBlock();
                                spawnParticlesNorm(state, wall.xNorm, crossYNorm, '#00f5d4', 7, 35, 125);
                                spawnParticlesNorm(state, wall.xNorm, crossYNorm, '#ff1e56', 4, 30, 100);
                                state.balls.splice(i, 1);
                                destroyed = true;
                                break;
                            }
                        }
                    }

                    if (destroyed) continue;

                    // Arkanoid Manual Intercept Paddle Swept Collision Check
                    if (!b.passedPaddle && b.prevXNorm <= PADDLE_X_NORM && b.xNorm >= PADDLE_X_NORM) {
                        b.passedPaddle = true;
                        const pad = getPaddleState(state);
                        if (pad.active && pad.champion) {
                            const denom = b.xNorm - b.prevXNorm;
                            const frac = denom > 0.000001 ? (PADDLE_X_NORM - b.prevXNorm) / denom : 0;
                            const crossYNorm = b.prevYNorm + (b.yNorm - b.prevYNorm) * frac;
                            const halfH = pad.heightNorm * 0.5 + ballRadiusNormY * 0.75;

                            if (Math.abs(crossYNorm - pad.yNorm) <= halfH) {
                                state.shotsBlocked += 1;
                                state.manualSaves += 1;
                                state.paddleFlash = 1.0;
                                state.screenShake = Math.max(state.screenShake, 6);

                                const champ = pad.champion;
                                champ.hp *= HUMAN_ATTRITION_CONFIG.paddleRetainHpFactor;

                                audio.playPaddleIntercept();
                                spawnRingNorm(state, PADDLE_X_NORM, crossYNorm, '#00f5d4', 56, 0.45);
                                spawnParticlesNorm(state, PADDLE_X_NORM, crossYNorm, '#00f5d4', 20, 60, 210);
                                spawnParticlesNorm(state, PADDLE_X_NORM, crossYNorm, '#fee440', 10, 45, 150);

                                if (champ.hp < HUMAN_ATTRITION_CONFIG.minPaddleUsableHp) {
                                    champ.hp = 0;
                                    champ.state = 'burned_out';
                                    state.humanBurnouts += 1;
                                    audio.playHumanBurnout();
                                    addFloatingTextNorm(state, PADDLE_X_NORM - 0.04, crossYNorm - 0.035, `SAVED! ${champ.label} BURNOUT`, '#ffbe0b');
                                    triggerAlert(`CLUTCH MANUAL SAVE — ${champ.label} SHIELD OVERLOADED INTO BURNOUT!`, 'amber');
                                } else {
                                    addFloatingTextNorm(
                                        state,
                                        PADDLE_X_NORM - 0.04,
                                        crossYNorm - 0.035,
                                        `MANUAL SAVE! (${champ.label} -90% HP)`,
                                        '#00f5d4'
                                    );
                                }

                                rosterDirty = true;
                                state.balls.splice(i, 1);
                                continue;
                            }
                        }
                    }

                    // Protected Core Breach Check
                    if (b.xNorm >= CORE_X_NORM - 0.005) {
                        triggerCoreBreach(b);
                        return;
                    }
                }

                // Track hovered hole or hovered 'moving' defender sprite in open space
                if (pointer.active) {
                    pointer.hovered = findHoleAtPointer(state, pointer.px, pointer.py);
                    pointer.hoveredDefender = pointer.hovered
                        ? null
                        : findMovingDefenderAtPointer(state, pointer.px, pointer.py);
                } else {
                    pointer.hovered = null;
                    pointer.hoveredDefender = null;
                }

                canvas.classList.toggle('recall-cursor', recallMode || Boolean(pointer.hoveredDefender));

                rosterSyncAccum += dt;
                if (rosterSyncAccum >= 0.25) {
                    rosterSyncAccum = 0;
                    rosterDirty = true;
                }

                hudSyncAccum += dt;
                if (hudSyncAccum >= 0.08) {
                    hudSyncAccum = 0;
                    syncHUD(false);
                }
            }

            function updateVisualEffects(st, dt) {
                for (let i = st.particles.length - 1; i >= 0; i--) {
                    const p = st.particles[i];
                    p.xNorm += p.vxNorm * dt;
                    p.yNorm += p.vyNorm * dt;
                    p.vxNorm *= 0.93;
                    p.vyNorm *= 0.93;
                    p.life -= dt;
                    if (p.life <= 0) st.particles.splice(i, 1);
                }

                for (let i = st.rings.length - 1; i >= 0; i--) {
                    st.rings[i].life -= dt;
                    if (st.rings[i].life <= 0) st.rings.splice(i, 1);
                }

                for (let i = st.floatingTexts.length - 1; i >= 0; i--) {
                    const ft = st.floatingTexts[i];
                    ft.yNorm -= 0.055 * dt;
                    ft.life -= dt;
                    if (ft.life <= 0) st.floatingTexts.splice(i, 1);
                }

                for (let i = st.reaBeams.length - 1; i >= 0; i--) {
                    st.reaBeams[i].life -= dt * 1.15;
                    if (st.reaBeams[i].life <= 0) st.reaBeams.splice(i, 1);
                }
            }

            function triggerCoreBreach(ball) {
                if (gameMode !== 'playing' || !state) return;
                gameMode = 'breaching';
                clearPointerHover();
                state.breachTimer = 1.15;
                state.screenShake = 18;
                cveBanner.style.display = 'none';
                audio.playCoreBreach();

                spawnRingNorm(state, CORE_X_NORM, ball.yNorm, '#ff1e56', 145, 0.95);
                spawnRingNorm(state, CORE_X_NORM, ball.yNorm, '#fee440', 95, 0.72);
                spawnParticlesNorm(state, CORE_X_NORM, ball.yNorm, '#ff1e56', 55, 80, 340);
                spawnParticlesNorm(state, CORE_X_NORM, ball.yNorm, '#fee440', 32, 60, 250);
                triggerAlert('CRITICAL BREACH — PROTECTED CORE COMPROMISED!', 'magenta');
                syncHUD(true);
            }

            function finalizeGameOver() {
                if (!state) return;
                gameMode = 'gameover';
                clearPointerHover();
                const { isNew, best } = saveBestTime(state.cfg.key, state.elapsed);

                goSubtitle.textContent = `${state.cfg.label} DIFFICULTY — INCIDENT POSTMORTEM`;
                goTime.textContent = formatTime(state.elapsed);
                goBest.textContent = formatTime(best);
                goRecord.style.display = isNew ? 'inline-block' : 'none';
                goBlocked.textContent = state.shotsBlocked.toLocaleString();
                goSaves.textContent = state.manualSaves.toLocaleString();
                goPatched.textContent = `${state.humanPatched} / ${state.aiPatched}`;
                goBurnouts.textContent = String(state.humanBurnouts);
                goRegressions.textContent = String(state.aiRegressions);
                goWaves.textContent = String(state.cveWavesSurvived);
                goPeak.textContent = `${state.attacker.pellets}B | ${Math.round(state.attacker.spreadDeg)}° | ${state.attacker.maxTargets}T`;

                modalGameOver.classList.remove('hidden');
                refreshBestLabels();
                syncHUD(true);
            }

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
                const hPrice = getNextHumanPrice(state);
                costHumanEl.textContent = `$${hPrice.toLocaleString()}`;
                btnBuyHuman.disabled = !playing || state.money < hPrice;

                const aPrice = getNextAiPrice(state);
                costAiEl.textContent = `$${aPrice.toLocaleString()}`;
                btnBuyAi.disabled = !playing || state.money < aPrice;

                if (state.walls.length >= MAX_WALLS) {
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

            /* =========================================================================
             * 13. CONTROLS, TOOLTIP TOGGLE, RECALL MODE, TOUCH LONG-PRESS & RESIZE
             * ========================================================================= */
            function setEconTooltipOpen(open) {
                chipBudget.classList.toggle('open', Boolean(open));
                chipBudget.setAttribute('aria-expanded', open ? 'true' : 'false');
            }

            function setDispatchMode(mode) {
                dispatchMode = mode;
                modeButtons.human_first.className = `mode-pill ${mode === 'human_first' ? 'active-auto' : ''}`;
                modeButtons.human_only.className = `mode-pill ${mode === 'human_only' ? 'active-human' : ''}`;
                modeButtons.ai_only.className = `mode-pill ${mode === 'ai_only' ? 'active-ai' : ''}`;
                modeButtons.nearest.className = `mode-pill ${mode === 'nearest' ? 'active-nearest' : ''}`;
            }

            function setRecallMode(enabled, silent = false) {
                recallMode = Boolean(enabled);
                btnRecallMode.classList.toggle('active-recall', recallMode);
                btnRecallMode.setAttribute('aria-pressed', recallMode ? 'true' : 'false');
                canvas.classList.toggle('recall-cursor', gameMode === 'playing' && (recallMode || Boolean(pointer.hoveredDefender)));
                if (!silent) {
                    if (recallMode) {
                        audio.playCancel();
                    } else {
                        audio.playQueue();
                    }
                }
            }

            function toggleRecallMode() {
                setRecallMode(!recallMode, false);
            }

            function cycleDispatchMode() {
                const idx = DISPATCH_MODES.indexOf(dispatchMode);
                const next = DISPATCH_MODES[(idx + 1) % DISPATCH_MODES.length];
                setDispatchMode(next);
                audio.playQueue();
            }

            function clearTouchLongPress() {
                if (touchPress.timer !== null) {
                    clearTimeout(touchPress.timer);
                    touchPress.timer = null;
                }
                touchPress.active = false;
                touchPress.pointerId = null;
                touchPress.moved = false;
                touchPress.fired = false;
            }

            /**
             * Resets the arena to a clean preview state behind the Start Menu modal
             * so stale post-game breach states or CVE banners never bleed through.
             */
            function resetToStartMenu() {
                gameMode = 'menu';
                clearTouchLongPress();
                clearPointerHover();
                setRecallMode(false, true);
                setEconTooltipOpen(false);
                cveBanner.style.display = 'none';
                modalPause.classList.add('hidden');
                modalGameOver.classList.add('hidden');
                modalStart.classList.remove('hidden');
                lblPause.textContent = 'PAUSE';

                state = createFreshState(selectedDiffKey);
                syncDiffBadge(selectedDiffKey);
                refreshBestLabels();
                syncHUD(true);
            }

            function startGame(diffKey = selectedDiffKey) {
                audio.ensure();
                clearTouchLongPress();
                clearPointerHover();
                setRecallMode(false, true);
                setEconTooltipOpen(false);
                state = createFreshState(diffKey);
                gameMode = 'playing';

                syncDiffBadge(diffKey);
                modalStart.classList.add('hidden');
                modalPause.classList.add('hidden');
                modalGameOver.classList.add('hidden');
                cveBanner.style.display = 'none';
                lblPause.textContent = 'PAUSE';

                triggerAlert(`${state.cfg.label} MODE — R-CLICK, HOLD, OR [R/X] TO CANCEL QUEUES & RECALL UNITS!`, 'cyan');
                syncHUD(true);
            }

            function togglePause() {
                if (gameMode === 'playing') {
                    gameMode = 'paused';
                    clearTouchLongPress();
                    clearPointerHover();
                    modalPause.classList.remove('hidden');
                    lblPause.textContent = 'RESUME';
                } else if (gameMode === 'paused') {
                    gameMode = 'playing';
                    modalPause.classList.add('hidden');
                    lblPause.textContent = 'PAUSE';
                }
            }

            function resizeCanvas() {
                const rect = stageEl.getBoundingClientRect();
                canvasW = Math.max(320, Math.floor(rect.width));
                canvasH = Math.max(220, Math.floor(rect.height));
                dpr = Math.min(window.devicePixelRatio || 1, 2);

                canvas.width = Math.floor(canvasW * dpr);
                canvas.height = Math.floor(canvasH * dpr);
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                render();
            }

            function getCanvasPoint(clientX, clientY) {
                const rect = canvas.getBoundingClientRect();
                return {
                    x: clientX - rect.left,
                    y: clientY - rect.top
                };
            }

            // Economic Breakdown Popover: tap-to-toggle on touch/click & dismiss on outside tap
            chipBudget.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = chipBudget.classList.contains('open');
                setEconTooltipOpen(!isOpen);
            });

            chipBudget.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    const isOpen = chipBudget.classList.contains('open');
                    setEconTooltipOpen(!isOpen);
                } else if (e.key === 'Escape') {
                    setEconTooltipOpen(false);
                }
            });

            document.addEventListener('pointerdown', (e) => {
                if (chipBudget.classList.contains('open') && !chipBudget.contains(e.target)) {
                    setEconTooltipOpen(false);
                }
            });

            // Gate pointer movement so modal overlays never move the Core Paddle or highlight holes
            window.addEventListener('pointermove', (e) => {
                if (gameMode !== 'playing') return;
                const pt = getCanvasPoint(e.clientX, e.clientY);
                pointer.yNorm = pxToNormY(pt.y);
            });

            canvas.addEventListener('pointermove', (e) => {
                if (gameMode !== 'playing') {
                    if (pointer.active || pointer.hovered || pointer.hoveredDefender) {
                        clearPointerHover();
                    }
                    return;
                }
                const pt = getCanvasPoint(e.clientX, e.clientY);
                pointer.px = pt.x;
                pointer.py = pt.y;
                pointer.yNorm = pxToNormY(pt.y);
                pointer.active = true;

                // Cancel pending touch long-press if finger drags beyond threshold (>12px)
                if (
                    e.pointerType === 'touch' &&
                    touchPress.active &&
                    e.pointerId === touchPress.pointerId
                ) {
                    const dist = Math.hypot(pt.x - touchPress.startX, pt.y - touchPress.startY);
                    if (dist > TOUCH_MOVE_CANCEL_PX) {
                        touchPress.moved = true;
                        if (touchPress.timer !== null) {
                            clearTimeout(touchPress.timer);
                            touchPress.timer = null;
                        }
                    }
                }
            });

            canvas.addEventListener('pointerleave', () => {
                clearPointerHover();
            });

            canvas.addEventListener('pointerdown', (e) => {
                if (gameMode !== 'playing' || e.button === 2) return;
                audio.ensure();
                const pt = getCanvasPoint(e.clientX, e.clientY);
                pointer.px = pt.x;
                pointer.py = pt.y;
                pointer.yNorm = pxToNormY(pt.y);
                pointer.active = true;

                // Touch Input: 380ms Long-Press triggers Secondary Action (isAltClick: true)
                if (e.pointerType === 'touch') {
                    clearTouchLongPress();
                    touchPress.active = true;
                    touchPress.pointerId = e.pointerId;
                    touchPress.startX = pt.x;
                    touchPress.startY = pt.y;
                    touchPress.moved = false;
                    touchPress.fired = false;

                    touchPress.timer = setTimeout(() => {
                        touchPress.timer = null;
                        if (!touchPress.active || touchPress.moved || gameMode !== 'playing') return;
                        touchPress.fired = true;
                        touchPress.lastLongPressMs = performance.now();
                        handleArenaClick(touchPress.startX, touchPress.startY, { isAltClick: true });
                    }, TOUCH_LONG_PRESS_MS);
                    return;
                }

                // Mouse / Pen Primary Click
                handleArenaClick(pt.x, pt.y, {
                    forceAltDispatch: Boolean(e.shiftKey),
                    isRecallModeClick: recallMode
                });
            });

            canvas.addEventListener('pointerup', (e) => {
                if (e.pointerType !== 'touch') return;
                if (!touchPress.active || e.pointerId !== touchPress.pointerId) return;

                const pt = getCanvasPoint(e.clientX, e.clientY);
                const wasFired = touchPress.fired;
                const wasMoved = touchPress.moved;
                clearTouchLongPress();

                if (wasFired || wasMoved || gameMode !== 'playing') return;

                handleArenaClick(pt.x, pt.y, {
                    forceAltDispatch: Boolean(e.shiftKey),
                    isRecallModeClick: recallMode
                });
            });

            canvas.addEventListener('pointercancel', (e) => {
                if (e.pointerType === 'touch' && e.pointerId === touchPress.pointerId) {
                    clearTouchLongPress();
                }
            });

            canvas.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                if (gameMode !== 'playing') return;
                // Suppress synthetic contextmenu emitted right after a touch long-press
                if (performance.now() - touchPress.lastLongPressMs < 650) return;
                audio.ensure();
                const pt = getCanvasPoint(e.clientX, e.clientY);
                pointer.px = pt.x;
                pointer.py = pt.y;
                pointer.yNorm = pxToNormY(pt.y);
                pointer.active = true;
                handleArenaClick(pt.x, pt.y, { isAltClick: true });
            });

            // Interactive Roster Strip: Click/Tap any active ('moving' or 'patching') pill to recall that exact unit
            rosterStrip.addEventListener('click', (e) => {
                if (gameMode !== 'playing' || !state) return;
                const pill = e.target.closest('.roster-pill.recallable');
                if (!pill) return;
                const defId = parseInt(pill.dataset.recallId, 10);
                if (!Number.isFinite(defId)) return;
                const def = state.defenders.find((d) => d.id === defId);
                if (def) {
                    audio.ensure();
                    recallDefender(state, def);
                }
            });

            diffCards.forEach((card) => {
                card.addEventListener('click', () => {
                    diffCards.forEach((c) => c.classList.remove('selected'));
                    card.classList.add('selected');
                    selectedDiffKey = card.dataset.diff;
                    audio.ensure();
                    audio.playQueue();

                    if (gameMode === 'menu') {
                        state = createFreshState(selectedDiffKey);
                        syncDiffBadge(selectedDiffKey);
                        syncHUD(true);
                    }
                });
            });

            Object.entries(modeButtons).forEach(([modeKey, btn]) => {
                btn.addEventListener('click', () => {
                    setDispatchMode(modeKey);
                    audio.playQueue();
                });
            });

            btnRecallMode.addEventListener('click', () => {
                audio.ensure();
                toggleRecallMode();
            });

            btnBuyHuman.addEventListener('click', () => buyDefender('human'));
            btnBuyAi.addEventListener('click', () => buyDefender('ai'));
            btnBuyWall.addEventListener('click', buyWall);

            btnStart.addEventListener('click', () => startGame(selectedDiffKey));
            btnReplay.addEventListener('click', () => startGame(state ? state.cfg.key : selectedDiffKey));
            btnMenu.addEventListener('click', resetToStartMenu);

            btnPause.addEventListener('click', togglePause);
            btnResume.addEventListener('click', togglePause);
            btnQuit.addEventListener('click', resetToStartMenu);

            btnSound.addEventListener('click', () => {
                const on = audio.toggle();
                lblSound.textContent = on ? 'SFX: ON' : 'SFX: OFF';
            });

            window.addEventListener('keydown', (e) => {
                if (e.repeat) return;
                const key = e.key.toLowerCase();

                if (e.code === 'Space' || key === ' ') {
                    if (gameMode === 'playing' || gameMode === 'paused') {
                        e.preventDefault();
                        togglePause();
                    }
                } else if (key === 'm') {
                    const on = audio.toggle();
                    lblSound.textContent = on ? 'SFX: ON' : 'SFX: OFF';
                } else if (key === 'r' || key === 'x') {
                    if (gameMode === 'playing' || gameMode === 'paused') {
                        audio.ensure();
                        toggleRecallMode();
                    }
                } else if (key === 'w') {
                    buyWall();
                } else if (key === 'd' || key === 'h') {
                    buyDefender('human');
                } else if (key === 'a') {
                    buyDefender('ai');
                } else if (e.key === 'Tab') {
                    if (gameMode === 'playing' || gameMode === 'paused') {
                        e.preventDefault();
                        cycleDispatchMode();
                    }
                }
            });

            window.addEventListener('resize', resizeCanvas);

            /* =========================================================================
             * 14. MAIN ANIMATION LOOP (Started on window.onload)
             * ========================================================================= */
            let lastTimestamp = 0;

            function gameLoop(timestamp) {
                if (!lastTimestamp) lastTimestamp = timestamp;
                const dt = (timestamp - lastTimestamp) / 1000;
                lastTimestamp = timestamp;

                update(dt);
                render();

                requestAnimationFrame(gameLoop);
            }

            window.onload = function () {
                refreshBestLabels();
                state = createFreshState(selectedDiffKey);
                syncDiffBadge(selectedDiffKey);
                resizeCanvas();
                syncHUD(true);
                requestAnimationFrame(gameLoop);
            };
        })();
    
