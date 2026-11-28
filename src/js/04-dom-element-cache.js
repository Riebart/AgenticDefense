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
