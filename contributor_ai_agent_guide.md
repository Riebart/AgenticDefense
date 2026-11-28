# Contributor & AI Agent Guide

This guide is for human contributors and LLM coding agents inspecting, auditing, or extending **AI Hacker vs. AI Defender** (`ai_hacker_vs_ai_defender_v3_4.html`).

---

## 1. Hard Architectural Rules

Any modification to this codebase **must** obey the following constraints:

1. **Single-File, Zero-Dependency Architecture:** Everything—HTML, CSS, JS, and Web Audio synthesis—must live inside a single `.html` file. Do **not** introduce external CDNs, npm packages, build tools, or split `.js`/`.css` files unless the repository architecture is explicitly redesigned.
2. **Normalized `[0, 1]` Simulation Invariant:** Never store physics or entity positions in raw pixel coordinates. Keep all simulation state in normalized `[0, 1]` space (`xNorm`, `yNorm`, `logicalSizeNorm`, `currentSizeNorm`) and convert via `getArenaRect()` only for rendering and pixel-accurate distance/angle calculations.
3. **Single Source of Truth for Click/Price Logic (`planHoleAction`):** Never duplicate dispatch, fallback, or escrow math between Canvas rendering (`drawWallsAndHoles`), hover tooltips, and click handlers (`handleArenaClick`). Always route through `planHoleAction()` so displayed costs and actual charges stay strictly synchronized.
4. **Update Loop Ordering Awareness:** In `update()`, `st.defenders` is iterated in array order. Because a Human completing a weld (`sealHoleCleanly`) or burning out (`triggerMidWeldBurnout`) mutates co-working AI bots' state or revokes supervision on that same tick, be careful when reordering defender loops so double-triggers or stale supervision checks cannot occur.

---

## 2. "Do Not Fix" Intentional Behaviors Checklist

Before flagging or "fixing" any of the following in a refactor or bug hunt, verify against [`IMPLEMENTATION_DETAILS.md`](./IMPLEMENTATION_DETAILS.md#6-confirmed-intended-gameplay-invariants-do-not-fix)—**all four are deliberate game design choices**:

* **DO NOT refund `paidCost` on Human mid-weld burnout**, and keep full `hole.cost` recomputation from the remaining `logicalSizeNorm`.
* **DO NOT remove the `MIN_HOLE_NORM * 0.75` floor in `triggerMidWeldBurnout`**, even though it can snap a 95%-completed hole slightly back open upon burnout.
* **DO NOT decouple ball collision from live `hole.currentSizeNorm` shrinkage** during active AI welds (even though an AI bot may later roll a $+40\%$ regression).
* **DO NOT refund spent costs (`def.paidCost` / `ticket.paidCost`) on co-working units or queued tickets when another actor cleanly seals a hole ($M = 0$)**, or when a player manually recalls an active worker. (Only manual LIFO cancellation of *unclaimed queued tickets* refunds `100%`, and AI claiming an `'any'` ticket refunds the $0.85\times$ rate delta.)

---

## 3. Known Minor Quirks & Low-Priority Polish Backlog

Independent code reviews conducted after v3.1, v3.3, and v3.4 confirmed **zero gameplay-breaking bugs or regressions**, while cataloging the following minor UI/edge-case quirks that make great candidates for a future v3.5 polish pass:

### From v3.4 Review
1. **`#chip-budget` Focus vs. `Space` Pause:** Clicking the gold Budget/Income chip leaves focus on `#chip-budget`, causing a subsequent `Space` keypress to toggle the Economic Breakdown tooltip instead of pausing the game.
   * *Suggested Fix:* Blur `#chip-budget` after pointer/mouse click (or call `e.preventDefault()` on `Space` in the global `keydown` handler when `gameMode === 'playing'`).
2. **Tooltip `z-index` Behind Modals:** `#top-hud` sits at `z-index: 25`, while modal overlays sit at `z-index: 40`. Inspecting the Economic Breakdown popover while paused or in a modal clips it behind the overlay.
   * *Suggested Fix:* Either close the tooltip when entering non-playing modes, or elevate the tooltip portal/HUD `z-index` appropriately.

### From v3.3 Review
3. **`#roster-strip` Click Race on 250ms Rebuilds:** The `#roster-strip` DOM is periodically rebuilt via `innerHTML` (~250ms cadence), which can occasionally swallow a slow `click` event between `pointerdown` and `pointerup`.
   * *Suggested Fix:* Switch the `#roster-strip` recall delegation listener from `click` to `pointerdown`.
4. **Hotkey & Touch Contextmenu Guards:** Tighten `keydown` guards so `Ctrl`/`Cmd` browser shortcuts (e.g., `Ctrl+R` reload) are ignored before triggering `[R]` Recall mode, and ensure touch `contextmenu` suppression stays clean across iOS/Android Safari.

### From v3.1 Audit
5. **Stacking Multiple `'any'` Tickets With 0 AI Bots Owned:** Early in a run (1 Human busy on Hole A, 0 AI Bots owned), clicking Hole B multiple times in `AUTO (H 1ST)` or `NEAREST` mode can queue multiple `{ desiredType: 'any' }` tickets on Hole B. Because a hole allows at most 1 Human, extra `'any'` tickets will forfeit unless the player buys an AI Bot or cancels them.
   * *Suggested Fix:* In `planHoleAction`, treat `'any'` as `'human'` when `aiCount === 0` so the 1-Human concurrency cap rejects duplicate tickets cleanly.
6. **Compact Viewport Vertical Fan-Out:** On shorter viewports (~400px arena height), `0.018` norm vertical fan-out (~7px) causes 27px defender sprites/rings to partially overlap, and 5+ bots near the top/bottom rails stack on the border clamp.
7. **En-Route Units Counted in Patching Pill Prefix:** When at least one unit is actively `'patching'`, `formatHolePillBadge` counts `hCount` and `aiCount` across both `'moving'` and `'patching'` workers, so a newly dispatched Human appears in `H+1AI 65%` before arriving on-site.

---

## 4. Lessons Learned & LLM Workflow Guidance

This game evolved iteratively across multiple model runs (from v1 $\to$ v2 $\to$ v3.1 $\to$ v3.2 $\to$ v3.3 $\to$ v3.4). If you are an AI agent or a developer directing AI agents on this single-file codebase (~2,000+ lines), follow these proven practices:

* **Chunk Large Feature Updates:** Attempting to rewrite multiple major subsystems (e.g., all of v2 $\to$ v3) in a single turn frequently triggers generation timeouts or truncation. Decompose major updates into **playable, self-contained incremental phases** (as done with v3.1 Multi-Actor $\to$ v3.2 Economy/Synergy $\to$ v3.3 Recall/Touch $\to$ v3.4 Ricochets/Tooltip/Bug Fixes).
* **Preserve Complete Output (No Placeholders):** Never leave placeholder comments (e.g., `// ... existing code ...`) when regenerating the single HTML file; always emit syntactically complete JavaScript and verify brace/module integrity.
* **Separate Implementation from Audit:** Running a dedicated read-only code review pass after each version increment caught subtle UI races (like `#roster-strip` rebuild click drops and `#chip-budget` `Space` focus) and verified every invariant before stacking the next phase on top.
* **Keep `localStorage` Best-Time Keys Versioned on Major Balance Shifts:** When economy or combat mechanics shift substantially (e.g., v2 $\to$ v3.x), bump the `localStorage` key prefix so leaderboards stay fair across versions.