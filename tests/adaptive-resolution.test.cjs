const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../src/js/15-adaptive-resolution.js'), 'utf8');
const WINDOW_AREA = 1280 * 720;
const SETTINGS_KEY = 'ahd-res-settings-v1';
const autoKey = (native) => `ahd-res-v1:2560x1440x${native}`;

const smooth = () => 16.7;
const slowEvery4 = (i) => (i % 4 === 3 ? 40 : 16.7);
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} !== ${expected}`);

function load({ search = '', native = 2, store = {}, mode = 'playing' } = {}) {
    const storage = new Map(Object.entries(store).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
    let tick = null;
    let now = 1000;
    const env = {
        location: { search },
        URLSearchParams,
        screen: { width: 2560, height: 1440 },
        localStorage: {
            getItem: (k) => (storage.has(k) ? storage.get(k) : null),
            setItem: (k, v) => storage.set(k, String(v))
        },
        console: { info() {} },
        document: { hidden: false },
        requestAnimationFrame(cb) { tick = cb; return 1; },
        resizeCanvas() { env.resizes += 1; },
        gameMode: mode,
        resizes: 0
    };
    env.window = { innerWidth: 1280, innerHeight: 720 };
    Object.defineProperty(env.window, 'devicePixelRatio', { configurable: true, get: () => native });
    runInNewContext(source, env);
    return {
        env,
        storage,
        res: env.window.__res,
        run(frames, dtFor) {
            for (let i = 0; i < frames; i++) {
                now += dtFor(i);
                tick(now);
            }
        },
        runUntil(limit, dtFor, done) {
            for (let i = 0; i < limit; i++) {
                now += dtFor(i);
                tick(now);
                if (done()) return i + 1;
            }
            return -1;
        }
    };
}

test('auto mode starts at native DPR capped at 2 and steps down by 0.05', () => {
    const capped = load({ native: 3 });
    near(capped.res.level, 2);
    near(capped.res.maxLevel, 2);

    const game = load();
    assert.equal(game.res.mode, 'auto');
    near(game.res.level, 2);
    const frames = game.runUntil(600, slowEvery4, () => game.res.level < 2);
    assert.ok(frames > 0, 'expected a step down under sustained frame skips');
    near(game.res.level, 1.95);
    assert.equal(game.env.resizes, 1);
});

test('auto mode never goes below the 0.5 floor', () => {
    const game = load({ native: 1, store: { [autoKey(1)]: { level: 0.52, area: WINDOW_AREA } } });
    near(game.res.level, 0.52);
    let lowest = game.res.level;
    for (let i = 0; i < 2000; i++) {
        game.run(1, slowEvery4);
        lowest = Math.min(lowest, game.res.level);
    }
    near(game.res.level, 0.5);
    assert.ok(lowest >= 0.5 - 1e-9, `level dipped to ${lowest}`);
    near(game.res.minLevel, 0.5);
});

test('frame skips outside active gameplay never change the resolution', () => {
    for (const mode of ['menu', 'paused', 'tutorial', 'settings', 'gameover', 'breaching']) {
        const game = load({ mode });
        game.run(600, slowEvery4);
        near(game.res.level, 2);
        assert.equal(game.env.resizes, 0, `${mode} triggered a resize`);
    }
});

test('auto mode probes back up after smooth play with a couple of stray misses', () => {
    const game = load({ native: 2, store: { [autoKey(2)]: { level: 1.5, area: WINDOW_AREA } } });
    near(game.res.level, 1.5);
    // One slow frame every 60 frames is at most 2 misses in any 90-frame window.
    const frames = game.runUntil(2000, (i) => (i % 60 === 59 ? 40 : 16.7), () => game.res.level > 1.5);
    assert.ok(frames > 0, 'expected a probe back up');
    near(game.res.level, 1.55);
});

test('manual API changes level, persists, notifies, and can switch back to auto', () => {
    const game = load();
    let calls = 0;
    let last = null;
    const off = game.res.subscribe((snap) => { calls += 1; last = snap; });

    assert.equal(game.res.setManualLevel(1.234), true);
    assert.equal(game.res.mode, 'manual');
    near(game.res.level, 1.23);
    near(game.env.window.devicePixelRatio, 1.23);
    assert.equal(game.env.resizes, 1);
    assert.equal(calls, 1);
    near(last.level, 1.23);
    assert.equal(last.mode, 'manual');
    const saved = JSON.parse(game.storage.get(SETTINGS_KEY));
    assert.equal(saved.mode, 'manual');
    near(saved.manualLevel, 1.23);

    off();
    assert.equal(game.res.setAuto(true), true);
    assert.equal(game.res.mode, 'auto');
    assert.equal(game.res.setAuto(true), false);
    assert.equal(calls, 1);
    assert.equal(JSON.parse(game.storage.get(SETTINGS_KEY)).mode, 'auto');
});

test('saved manual setting is restored on load and is never auto-adjusted', () => {
    const game = load({ store: { [SETTINGS_KEY]: { mode: 'manual', manualLevel: 0.8 } } });
    assert.equal(game.res.mode, 'manual');
    near(game.res.level, 0.8);
    game.run(600, slowEvery4);
    near(game.res.level, 0.8);
    assert.equal(game.env.resizes, 0);
});

test('a learned level from a much larger window is ignored', () => {
    const game = load({ store: { [autoKey(2)]: { level: 0.6, area: WINDOW_AREA * 2 } } });
    near(game.res.level, 2);
});

test('URL overrides lock the resolution and take precedence over saved settings', () => {
    const fixed = load({ search: '?res=1', native: 2, store: { [SETTINGS_KEY]: { mode: 'manual', manualLevel: 0.8 } } });
    assert.equal(fixed.res.mode, 'fixed');
    near(fixed.res.level, 1);
    assert.equal(fixed.res.setManualLevel(1.5), false);
    assert.equal(fixed.res.setAuto(false), false);
    near(fixed.res.level, 1);

    const native = load({ search: '?res=native', native: 1.5 });
    assert.equal(native.res.mode, 'fixed');
    near(native.res.level, 1.5);

    const perf = load({ search: '?perf=1', native: 2 });
    assert.equal(perf.res.mode, 'fixed');
    near(perf.res.level, 2);

    const explicit = load({ search: '?perf=1&res=1', native: 2 });
    near(explicit.res.level, 1);

    near(load({ search: '?res=0.1', native: 2 }).res.level, 0.5);
    near(load({ search: '?res=3', native: 1.5 }).res.level, 1.5);
});

test('smooth play at native resolution never steps down', () => {
    const game = load();
    game.run(1500, smooth);
    near(game.res.level, 2);
    assert.equal(game.env.resizes, 0);
});
