const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../src/js/15-jit-tutorial.js'), 'utf8');

function makeClassList(initial = []) {
    const classes = new Set(initial);
    return {
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
        contains: (name) => classes.has(name),
        has: (name) => classes.has(name)
    };
}

function setup() {
    const elements = new Map();
    const modalClasses = makeClassList(['hidden']);
    const state = { defenders: [], walls: [], money: 0,
        attacker: { lockedHoleIds: [], pellets: 1, spreadDeg: 90, maxTargets: 1 } };
    const env = { state, gameMode: 'playing', window: {}, INITIAL_SPREAD_DEG: 90, MAX_WALLS: 8,
        getNextWallPrice: () => 100, getNextAiPrice: () => 25, getNextHumanPrice: () => 50,
        computeEconomicBreakdown: () => ({}),
        getLesson: (id) => ({ title: id, inTheGame: 'game', inRealLife: 'life', why: 'why' }),
        document: { getElementById(id) {
            if (!elements.has(id)) {
                elements.set(id, {
                    checked: true,
                    classList: id === 'modal-tutorial' ? modalClasses : makeClassList(),
                    focus() {},
                    textContent: ''
                });
            }
            return elements.get(id);
        } },
        clearTouchLongPress() {}, clearPointerHover() {}, lastTimestamp: 0, audio: {} };
    const api = runInNewContext(source + '\n({ tutorialBeginRun, tutorialContinue, tutorialEvaluate, tutorialNote, tutorialResetRun, ids: () => [...tutorialQueue] });', env);
    return { env, api, state, modalClasses, tips: env.window.__tutorialTips };
}

test('enabled tutorials show the intro immediately and queue later tips', () => {
    const { api, env, modalClasses, tips } = setup();
    api.tutorialBeginRun();
    assert.equal(env.document.getElementById('tutorial-title').textContent, 'tutorial-tips-intro');
    assert.equal(env.gameMode, 'tutorial');
    assert.ok(!modalClasses.contains('hidden'));
    assert.equal(tips.count(), 0);
    api.tutorialContinue();
    assert.equal(env.gameMode, 'playing');
    assert.ok(modalClasses.contains('hidden'));
    api.tutorialNote('projectile-routing');
    api.tutorialEvaluate();
    assert.deepEqual(Array.from(api.ids()), ['projectile-routing']);
    assert.equal(tips.count(), 1);
});

test('disabled tutorials never show the intro or queue tips', () => {
    const { api, env, modalClasses, tips } = setup();
    env.document.getElementById('tutorial-opt-in').checked = false;
    api.tutorialBeginRun();
    assert.equal(env.gameMode, 'playing');
    assert.ok(modalClasses.contains('hidden'));
    assert.equal(tips.count(), 0);
    api.tutorialNote('projectile-routing');
    api.tutorialEvaluate();
    assert.deepEqual(Array.from(api.ids()), []);
});

test('discovery never opens the reader; later priority does not overtake earlier tips', () => {
    const { api, env, tips } = setup();
    const arrivals = [];
    tips.subscribe(({ count, arrived }) => { if (arrived) arrivals.push(count); });
    api.tutorialBeginRun();
    api.tutorialContinue();
    api.tutorialNote('projectile-routing');
    api.tutorialEvaluate();
    api.tutorialNote('dispatch-basics');
    api.tutorialNote('cve-wave');
    api.tutorialEvaluate();
    api.tutorialEvaluate();
    assert.deepEqual(Array.from(api.ids()), ['projectile-routing', 'cve-wave', 'dispatch-basics']);
    assert.deepEqual(arrivals, [1, 3]);
    assert.equal(env.gameMode, 'playing');
    tips.open();
    assert.equal(env.document.getElementById('tutorial-title').textContent, 'projectile-routing');
    assert.equal(tips.count(), 2);
});

test('stale recall expires and can qualify again; reset clears pending tips', () => {
    const { api, state, tips } = setup();
    api.tutorialBeginRun();
    api.tutorialContinue();
    state.defenders.push({ type: 'ai', state: 'moving' });
    api.tutorialEvaluate();
    assert.equal(tips.count(), 1);
    state.defenders[0].state = 'idle';
    api.tutorialEvaluate();
    assert.equal(tips.count(), 0);
    state.defenders[0].state = 'moving';
    api.tutorialEvaluate();
    assert.equal(tips.count(), 1);
    api.tutorialResetRun();
    assert.equal(tips.count(), 0);
});

test('graphics tip qualifies only in Auto below 1.0', () => {
    for (const [mode, level, expected] of [['auto', 0.95, 1], ['auto', 1, 0], ['manual', 0.6, 0]]) {
        const { api, env, tips } = setup();
        env.window.__res = { mode, level };
        api.tutorialBeginRun();
        api.tutorialContinue();
        assert.equal(tips.count(), expected);
    }
});
