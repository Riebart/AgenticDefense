const assert = require('node:assert/strict');
const test = require('node:test');
const { loadGame } = require('./harness.cjs');

function runCrossing({ slide = 0, speed = 1, isFoothold = false }) {
  const game = loadGame({ seed: 42 });
  const state = game.createFreshState('medium');
  const wall = state.walls[0];
  wall.holes.length = 0;
  wall.targetXNorm = wall.xNorm + slide;
  state.walls.length = 1;
  for (const key of ['fireTimer', 'upgradeTimer', 'holeTimer', 'cveTimer']) state[key] = 100;
  state.attacker.reaCharge = 0;
  state.balls.length = 0;
  state.balls.push({ xNorm: wall.xNorm - 0.01, yNorm: 0.5, vxNorm: speed, vyNorm: 0,
    trail: [], passedWallIds: new Set(), passedPaddle: false, isFoothold });
  const before = state.shotsBlocked;
  game.setState(state, 'playing');
  game.update(0.02);
  return { remaining: state.balls.length, blocks: state.shotsBlocked - before, charge: state.attacker.reaCharge };
}

test('sealed wall blocks a projectile swept across it in one update', () => {
  const result = runCrossing({});
  assert.equal(result.remaining, 0);
  assert.equal(result.blocks, 1);
});

test('wall sliding away prevents a crossing that would hit a static wall', () => {
  const result = runCrossing({ slide: 0.03 });
  assert.equal(result.remaining, 1);
  assert.equal(result.blocks, 0);
});

test('blocking foothold projectiles does not grant the normal block charge bonus', () => {
  const normal = runCrossing({});
  const foothold = runCrossing({ isFoothold: true });
  assert.equal(foothold.blocks, 1);
  assert.ok(normal.charge > foothold.charge);
});
