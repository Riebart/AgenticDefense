# Game correctness tests

From the repository root with Node 22 and Python 3:

```sh
python3 tools/build_index.py --check
node --test tests/*.test.cjs
```

To include the differential simulation replay, create a separate worktree at the issue #7 baseline:

```sh
git worktree add --detach ../agentic-defense-baseline b33f1a941c0be74ecead4f427b798099af95e71b
GAME_BASELINE_ROOT=../agentic-defense-baseline node --test tests/*.test.cjs
```

Without `GAME_BASELINE_ROOT`, Node reports the replay as skipped. The harness loads each checkout through its own JavaScript assembler. The replay compares initial state, then state and RNG call count after each update. It drives simulation updates directly and does not yet cover Canvas rendering, input events, or browser behavior.
