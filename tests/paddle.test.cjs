const assert = require('node:assert/strict');
const test = require('node:test');
const { loadGame } = require('./harness.cjs');

test('same-tick paddle crossings consume stamina in reverse projectile order', () => {
  const game = loadGame({ seed: 42 });
  const state = game.createFreshState('medium');
  const human = state.defenders.find(d => d.type === 'human');
  state.defenders = [human];
  human.state = 'idle';
  human.hp = human.maxHp;
  for (const key of ['fireTimer', 'upgradeTimer', 'holeTimer', 'cveTimer']) state[key] = 100;
  const shot = () => ({ xNorm: 0.906, yNorm: 0.5, vxNorm: 1, vyNorm: 0, trail: [], passedWallIds: new Set(state.walls.map(wall => wall.id)), passedPaddle: false });
  const [first, second, third] = [shot(), shot(), shot()];
  state.balls.splice(0, state.balls.length, first, second, third);
  const { shotsBlocked, manualSaves, humanBurnouts } = state;
  game.setState(state, 'playing');
  game.update(0.02);
  assert.equal(state.manualSaves, manualSaves + 2);
  assert.equal(state.shotsBlocked, shotsBlocked + 2);
  assert.equal(state.humanBurnouts, humanBurnouts + 1);
  assert.equal(human.state, 'burned_out');
  assert.equal(human.hp, 0);
  assert.equal(state.balls.length, 1);
  assert.equal(state.balls[0], first);
  assert.equal(first.passedPaddle, true);
});
