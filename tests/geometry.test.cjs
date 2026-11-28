const assert = require('node:assert/strict');
const test = require('node:test');
const { loadGame } = require('./harness.cjs');

test('arena conversion keeps minimum height and tracks size changes', () => {
  const game = loadGame();
  game.setSize(320, 160);
  assert.equal(game.getArenaRect().height, 180);
  assert.equal(game.normToPxY(0.5), 128);
  assert.equal(game.pxToNormY(-100), 0);
  assert.equal(game.pxToNormY(999), 1);
  game.setSize(960, 540);
  assert.equal(game.getArenaRect().width, 960);
  assert.equal(game.getArenaRect().height, 488);
  assert.equal(game.pxToNormY(game.normToPxY(0.25)), 0.25);
});

test('long playing update behaves like an update at the 50 ms cap', () => {
  function run(dt) {
    const game = loadGame({ seed: 42 });
    game.setState(game.createFreshState('medium'), 'playing');
    game.update(dt);
    return [game.snapshot(), game.randomCalls()];
  }
  assert.deepEqual(run(0.2), run(0.05));
});
