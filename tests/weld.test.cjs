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
  const human = state.defenders.find(d => d.type === 'human');
  assert.ok(human, 'expected a starting human defender');
  function assign(def, progress, hp) {
    Object.assign(def, { state: 'patching', targetWallId: wall.id, targetHoleId: hole.id, patchProgress: progress, patchDuration: 1, paidCost: 100, hp, weldSfxTimer: 1 });
  }
  game.setState(state, 'playing');
  return { game, state, wall, hole, human, assign };
}

test('an unstaffed hole grows but an active human weld stops passive growth', () => {
  const open = fixture();
  open.game.update(0.02);
  assert.ok(open.hole.logicalSizeNorm > 0.08);
  const staffed = fixture();
  staffed.assign(staffed.human, 0.25, staffed.human.maxHp);
  staffed.game.update(0.02);
  assert.equal(staffed.hole.logicalSizeNorm, 0.08);
  assert.ok(staffed.hole.currentSizeNorm < staffed.hole.logicalSizeNorm);
});

test('a human weld clears the hole, lock, escrow, and competing assignment once', () => {
  const { game, state, wall, hole, human, assign } = fixture();
  const other = { ...human, id: 9002, trail: [] };
  state.defenders.push(other);
  assign(human, 0.99, human.maxHp);
  assign(other, 0.99, other.maxHp);
  const ticket = { paidCost: 100 };
  hole.queueTickets.push(ticket);
  state.attacker.lockedHoleIds.push(hole.id);
  const initialPatched = state.humanPatched;
  game.update(0.02);
  assert.equal(state.humanPatched, initialPatched + 1);
  assert.ok(!wall.holes.includes(hole));
  assert.ok(!state.attacker.lockedHoleIds.includes(hole.id));
  assert.equal(ticket.paidCost, 0);
  assert.equal(hole.queueTickets.length, 0);
  for (const defender of [human, other]) {
    assert.equal(defender.targetHoleId, null);
    assert.equal(defender.paidCost, 0);
  }
});

test('mid-weld burnout leaves a smaller open hole and releases the human', () => {
  const { game, state, wall, hole, human, assign } = fixture();
  const initialBurnouts = state.humanBurnouts;
  assign(human, 0.5, 0);
  game.update(0.02);
  assert.ok(wall.holes.includes(hole));
  assert.equal(hole.logicalSizeNorm, 0.04);
  assert.equal(human.state, 'returning_burnout');
  assert.equal(human.targetHoleId, null);
  assert.equal(human.paidCost, 0);
  assert.equal(state.humanBurnouts, initialBurnouts + 1);
});
