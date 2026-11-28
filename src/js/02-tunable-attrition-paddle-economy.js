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
