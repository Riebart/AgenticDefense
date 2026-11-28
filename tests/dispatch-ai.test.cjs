const assert = require('node:assert/strict');
const test = require('node:test');
const { loadGame } = require('./harness.cjs');

function fixture() {
  const game = loadGame({ seed: 42 });
  const state = game.createFreshState('medium');
  const wall = state.walls[0];
  const hole = { id: 9001, yNorm: 0.5, logicalSizeNorm: 0.08, currentSizeNorm: 0.08, cost: 100, queueTickets: [], breachHits: 0, spawnFlash: 0, foothold: null };
  wall.holes.splice(0, wall.holes.length, hole);
  for (const key of ['fireTimer', 'upgradeTimer', 'holeTimer', 'cveTimer']) state[key] = 100;
  state.balls.length = 0;
  game.setState(state, 'playing');
  return { game, state, wall, hole, human: state.defenders.find(d => d.type === 'human') };
}

test('human dispatch rejects one dollar short, accepts exact funds, and enforces the cap', () => {
  const { game, state, wall, hole, human } = fixture();
  game.setDispatchFilter('human_only');
  const { cost } = game.planHoleAction(state, wall, hole);
  state.money = cost - 1;
  game.executeHoleDispatch(wall, hole, false);
  assert.equal(state.money, cost - 1);
  assert.equal(human.state, 'idle');
  state.money = cost;
  game.executeHoleDispatch(wall, hole, false);
  assert.equal(state.money, 0);
  assert.equal(human.targetHoleId, hole.id);
  assert.equal(human.paidCost, cost);
  assert.equal(game.planHoleAction(state, wall, hole).blockedReason, 'MAX 1 HUMAN');
});

test('recovering human claims an already-paid queue ticket in the recovery tick', () => {
  const { game, state, wall, hole, human } = fixture();
  state.defenders = [human];
  game.setDispatchFilter('human_only');
  human.state = 'burned_out';
  human.hp = 0;
  const { cost } = game.planHoleAction(state, wall, hole);
  state.money = cost;
  game.executeHoleDispatch(wall, hole, false);
  assert.equal(state.money, 0);
  assert.equal(hole.queueTickets.length, 1);
  game.update(0.02);
  assert.equal(human.state, 'burned_out');
  assert.equal(hole.queueTickets.length, 1);
  human.hp = human.maxHp;
  game.update(0.02);
  assert.equal(human.state, 'moving');
  assert.equal(human.targetHoleId, hole.id);
  assert.equal(human.paidCost, cost);
  assert.equal(hole.queueTickets.length, 0);
});

for (const [supervised, roll, outcome] of [
  [false, 0.25 - Number.EPSILON, 'seal'], [false, 0.25, 'partial'],
  [false, 0.75 - Number.EPSILON, 'partial'], [false, 0.75, 'regress'],
  [true, 0.5 - Number.EPSILON, 'seal'], [true, 0.5, 'partial'], [true, 0.99, 'partial']
]) {
  test(`AI weld: supervised=${supervised}, roll=${roll} gives ${outcome}`, () => {
    const { game, state, wall, hole, human } = fixture();
    const ai = game.addDefender(state, 'ai');
    const assignment = { state: 'patching', targetWallId: wall.id, targetHoleId: hole.id, patchProgress: 1, paidCost: 100 };
    Object.assign(ai, assignment);
    if (supervised) Object.assign(human, assignment);
    const regressions = state.aiRegressions;
    game.nextRoll(roll);
    game.resolveCompletedWeld(state, ai, wall, hole);
    assert.equal(ai.state, 'returning');
    assert.equal(ai.paidCost, 0);
    assert.equal(wall.holes.includes(hole), outcome !== 'seal');
    if (outcome === 'partial') assert.equal(hole.logicalSizeNorm, 0.04);
    if (outcome === 'regress') assert.ok(hole.logicalSizeNorm > 0.08);
    assert.equal(state.aiRegressions, regressions + Number(outcome === 'regress'));
  });
}
