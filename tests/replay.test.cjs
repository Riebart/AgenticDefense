const assert = require('node:assert/strict');
const test = require('node:test');
const { loadGame } = require('./harness.cjs');

const baselineRoot = process.env.GAME_BASELINE_ROOT;

function replay(root) {
  const game = loadGame({ root, seed: 42 });
  game.setSize(960, 540);
  game.setState(game.createFreshState('medium'), 'playing');
  return game;
}

test('seeded simulation matches the pinned baseline at each tick', {
  skip: baselineRoot ? false : 'Set GAME_BASELINE_ROOT to the pinned baseline worktree'
}, () => {
  const baseline = replay(baselineRoot);
  const candidate = replay();
  const compare = tick => {
    assert.deepEqual(JSON.parse(candidate.snapshot()), JSON.parse(baseline.snapshot()), `state at tick ${tick}`);
    assert.equal(candidate.randomCalls(), baseline.randomCalls(), `random calls at tick ${tick}`);
  };
  compare(0);
  for (let tick = 1; tick <= 360; tick++) {
    const dt = tick % 60 === 0 ? 0.2 : 1 / 60;
    baseline.update(dt);
    candidate.update(dt);
    compare(tick);
  }
});
