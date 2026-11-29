const { execFileSync } = require('node:child_process');
const path = require('node:path');
const vm = require('node:vm');

function loadGame({ seed = 1, root = path.resolve(__dirname, '..'), rolls = [] } = {}) {
  const source = execFileSync('python3', ['-c', 'import sys; sys.path.insert(0, "tools"); import build_index; print(build_index.javascript(), end="")'], { cwd: root, encoding: 'utf8' });
  const end = /\}\)\(\);\s*$/;
  if (!end.test(source)) throw new Error('Expected the game IIFE at the end of the assembled script');
  const noop = () => {};
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      style: {}, dataset: {}, addEventListener: noop, setAttribute: noop,
      classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
      getContext: () => ({}), querySelectorAll: () => []
    });
    return elements.get(id);
  };
  let randomCalls = 0;
  const scripted = [...rolls];
  const math = Object.create(Math);
  math.random = () => {
    randomCalls++;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return scripted.length ? scripted.shift() : seed / 4294967296;
  };
  const sandbox = {
    Math: math, window: { addEventListener: noop },
    document: { getElementById: element, querySelector: element, querySelectorAll: () => [], addEventListener: noop },
    requestAnimationFrame: noop, clearTimeout, setTimeout
  };
  const hook = `globalThis.gameTest = {
    getArenaRect, normToPxY, pxToNormY, update, createFreshState,
    planHoleAction, executeHoleDispatch, addDefender, resolveCompletedWeld,
    setDispatchFilter(mode) { dispatchMode = mode; },
    setSize(w, h) { canvasW = w; canvasH = h; },
    setState(next, mode) { state = next; gameMode = mode; },
    snapshot() {
      return JSON.stringify({ gameMode, state }, (_, value) =>
        value instanceof Set ? [...value] : value instanceof Map ? [...value.entries()] : value);
    }
  };`;
  vm.runInNewContext(source.replace(end, () => `${hook}\n})();`), sandbox, { filename: 'assembled-game.test.js' });
  return { ...sandbox.gameTest, randomCalls: () => randomCalls, nextRoll: value => scripted.unshift(value) };
}

module.exports = { loadGame };
