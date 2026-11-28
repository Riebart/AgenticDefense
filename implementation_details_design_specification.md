# Implementation Details & Design Decisions

This document provides the complete technical and design specification for **AI Hacker vs. AI Defender: Definitive Edition v3.4** (`ai_hacker_vs_ai_defender_v3_4.html`), including exact simulation math, architectural choices made during development, and **confirmed intentional gameplay behaviors** that must be preserved.

---

## 1. Core Architecture & Invariants

* **Zero-Dependency Single-File Design:** All HTML, CSS (neon cyber-arcade styling, CRT scanlines, responsive breakpoints), vanilla JavaScript simulation logic, and Web Audio synthesis reside inside a single `.html` file wrapped in an IIFE organized into modular sections.
* **Fixed-Clamp Delta Time:** The main `requestAnimationFrame` loop clamps frame delta time via `Math.min(dt, 0.05)` so tab-switching or frame hitches never teleport projectiles through walls or instantaneously drain/accrue economy timers.
* **Normalized `[0, 1]` Arena Coordinate Space:**
  * All entity positions and sizes (`xNorm`, `yNorm`, `logicalSizeNorm`, `currentSizeNorm`) live in normalized `[0, 1]` arena coordinates and convert to pixels via `getArenaRect()` only during rendering and pixel-space distance/angle calculations.
  * Window resizing dynamically reflows the arena without corrupting entity positions or trajectories.
  * Key horizontal anchors:
    * Attacker turret (`ARTEX`): $x = 0.058$
    * Home Base: `HOME_BASE_X_NORM = 0.872`
    * Arkanoid Core Shield Paddle: $x = 0.916$
    * Protected Core: $x = 0.952$
* **Swept Relative Wall-Ball Collision:** Ball crossings against vertical firewalls use swept line-segment checks (`relPrev <= 0 && relCurr >= 0` using `prevXNorm`), eliminating high-velocity tunneling and handling smooth wall formation slides cleanly.
* **Neighbor-Clamped Hole Geometry:** `getMaxAllowedHoleSizeAt(wall, yNorm, excludeHoleId)` clamps spawning, passive hole growth, REA widening, and AI regressions against canonical `other.logicalSizeNorm` and vertical arena margins so holes and cost pills never overlap or clip off-screen.

---

## 2. Economy, Pricing & Smart Escrow System

### 2.1 Income & Cashflow Model
Each second during active gameplay, budget accrues according to:

$$\text{Net Income} = \max\left(2.0,\; \text{BaseIncome}_{\text{diff}} - 1.50 \cdot \max(0,\; N_{\text{walls}} - 2) - 0.45 \cdot N_{\text{unpatched}}\right)$$

* `MIN_NET_INCOME = 2.0`: Prevents soft-lock death spirals when flooded with walls and breaches.
* **Firewall Upkeep:** `` `$1.50/s` `` per wall beyond the 2 starting walls. Introduced to counter unchecked late-game wall hoarding.
* **Open Breach Drain:** `` `$0.45/s` `` per hole with **0 defenders actively `'patching'`** it. Encourages active triage instead of ignoring outer/inner minor breaches.
* **Economic Breakdown Tooltip (v3.4):** Live-updated in `syncHUD()` on `#chip-budget` (`.hud-chip.gold`), showing Base Income, Firewall Upkeep, Open Breach Drain, active `FLOOR CLAMPED +$2.0/s` badge when raw net income dips below `MIN_NET_INCOME`, and final Net Income.

### 2.2 Separate Purchase Ladders
Originally both Humans and AI Bots shared `DEFENDER_PRICE_SCALE = 4.0`. In v3.2, scaling was decoupled so AI Bots can scale into affordable swarms while Humans remain high-impact, scarce specialists:

* **Wall Purchase:** Starts at `` `$100` ``, scales at $1.75\times$ per bought wall, capped at `8` total walls.
* **Human Engineer Purchase (`HUMAN_PRICE_SCALE = 4.0`):**
  $$\text{Price}_{\text{human}} = \text{round}\left(50 \cdot 4.0^{\text{humansBought}}\right)$$
  Progression: `` `$50` ``, `` `$200` ``, `` `$800` ``, `` `$3,200` ``...
* **AI Bot Purchase (`AI_PRICE_SCALE = 1.2`):**
  $$\text{Price}_{\text{ai}} = \text{round}\left(25 \cdot 1.2^{\text{aisBought}}\right)$$
  Progression: `` `$25` ``, `` `$30` ``, `` `$36` ``, `` `$43` ``...

### 2.3 Breach Repair Pricing (`1.0x` Human vs. `0.15x` AI)
* **Wall Cost Factor:** Multiplicative depth penalty $F(w) = 1.5^{w}$ where $w = \text{wallIndex}$ (outermost wall $w = 0 \implies 1.0\times$, inner walls $1.5\times, 2.25\times, 3.38\times, \dots$).
* **Human Baseline Cost (`computeHoleCost`):**
  $$\text{Cost}_{\text{human}} = \max\left(5,\; \text{round}\left(\text{logicalSizeNorm} \cdot 235 \cdot 1.5^{\text{wallIndex}}\right)\right)$$
* **AI Repair Cost (`AI_FIX_COST_MULT = 0.15`, `computeAiHoleCost`):**
  $$\text{Cost}_{\text{ai}} = \max\left(1,\; \text{round}\left(\text{Cost}_{\text{human}} \cdot 0.15\right)\right)$$
* **Unified Action Planner (`planHoleAction`):** Both `handleArenaClick` and Canvas rendering (`drawWallsAndHoles` pills & hover tooltips) query a single pure decision helper `planHoleAction()`. This guarantees displayed badge prices and dispatch behavior can never desynchronize.
* **Ambiguous Queue Escrow & Budget Fallback:**
  * In `'any'` modes (`human_first`, `nearest`), when both unit types are owned and busy on a hole eligible for `'any'`, clicking escrows `humanCost` ($1.0\times$) if affordable.
  * When an AI Bot claims an `'any'` ticket in `tryClaimQueuedJob`, `aiCost` is computed from `bestTicket.paidCost` (`computeAiHoleCost(bestTicket.paidCost)`) rather than the hole's potentially grown current size. The exact delta (`bestTicket.paidCost - aiCost`) is immediately refunded with `+$X AI RATE` floating text, preserving strict accounting (`refundDelta + aiCost === ticket.paidCost`).
  * **Budget Step-Down Fallback:** If the player owns an AI Bot and cannot afford `humanCost` ($1.0\times$) in an `'any'` mode—whether idle or busy—but *can* afford `aiCost` ($0.15\times$), `planHoleAction` seamlessly steps down to dispatching or queueing `'ai'` at `aiCost` instead of rejecting with `NEED $X!`.

---

## 3. Multi-Actor Hole Dispatch & Multiplicative Closure

Refactored in v3.1 from a strict 1-hole-to-1-defender lock to a concurrent multi-actor architecture:

### 3.1 Concurrency & Data Model
* **Concurrency Limits:** Each hole allows at most **1 Human** (`moving`, `patching`, or queued `'human'` ticket combined) plus **unlimited AI Bots** (`moving`, `patching`, or queued `'ai'` tickets).
  * Clicking a hole that already has a Human claim rejects (`MAX 1 HUMAN` + error SFX) in `human_only` mode, or automatically falls back to dispatching/queueing an AI Bot in `human_first` and `nearest` modes (rejecting if 0 AI Bots are owned).
  * `tryClaimQueuedJob` blocks a Human from claiming an `'any'` ticket on a hole that already has a Human assigned or queued.
* **Separated Hole Sizes:**
  * `hole.logicalSizeNorm`: Canonical vulnerability size. Initialized on spawn, grown by passive `holeGrowthNorm` **only when 0 units are actively `'patching'`**, and mutated by REA widening, Human burnout/recall, and completed welds. Used for neighbor-gap clamping, click pricing, and computing `def.patchDuration` upon unit arrival.
  * `hole.currentSizeNorm`: Live visual and ball-collision aperture recomputed every frame from `hole.logicalSizeNorm` multiplied by the live shrinkage factors of all actively `'patching'` defenders.
* **Per-Defender Weld State & Ticket Queue:**
  * Moved `patchProgress`, `patchDuration`, and `paidCost` off `hole` and onto each `defender`.
  * Replaced scalar hole queue fields with `hole.queueTickets = []`, where each ticket is `{ id, order, desiredType: 'human' | 'ai' | 'any', paidCost }`.

### 3.2 Multiplicative Closure & Human-in-the-Loop Synergy
When a defender arrives at a hole and enters `'patching'`, its `def.patchDuration` is calculated from the hole's current `logicalSizeNorm` (scaled between $0.6\times$ and $2.2\times$ of the `3.0s` Human / `1.5s` AI baseline).

When `def.patchProgress >= 1.0`, a closure multiplier $M$ is rolled:
* **Human Engineer:** Guaranteed $M = 0$ (Clean Seal).
* **Unsupervised AI Bot:** $25\%$ Clean ($M = 0$), $50\%$ Partial ($M = 0.5$), $25\%$ Regression ($M = 1.4$).
* **Supervised AI Bot (Human-in-the-Loop Synergy):** Triggered strictly when `isHoleActivelySupervised(st, holeId)` is true—meaning a Human Engineer is **actively `'patching'`** (`state === 'patching'`) on the same hole (`moving` en route or queued does **not** count). Rolls **$50\%$ Clean ($M = 0$) / $50\%$ Partial ($M = 0.5$) / $0\%$ Regression**.

Applying $M$:
* **Partial ($M = 0.5$):** `hole.logicalSizeNorm = Math.max(MIN_HOLE_NORM * 0.8, hole.logicalSizeNorm * 0.5)`, recompute `hole.cost`.
* **Regression ($M = 1.4$):** `hole.logicalSizeNorm = Math.max(hole.logicalSizeNorm, Math.min(maxSafe, hole.logicalSizeNorm * 1.4))`, increment `st.aiRegressions`, play regression SFX/VFX, recompute `hole.cost`.
* For $M > 0$, **only** the finishing AI Bot transitions to `'returning'`; all co-working units continue uninterrupted, and subsequent completions multiply the newly updated `hole.logicalSizeNorm`. Because multiplication is associative and commutative, staggered and same-frame completions resolve consistently.
* **Full Closure ($M = 0$) & Cost Forfeiture:** Calls `sealHoleCleanly`:
  * Removes the hole and any staged Web-Shell Foothold.
  * Transitions all other `'moving'` and `'patching'` defenders targeting that hole to `'returning'` (stopping any co-working Human's stamina drain immediately with remaining HP intact).
  * Clears all remaining `hole.queueTickets`.
  * **Forfeits all spent fees:** Zeroes `def.paidCost` and `ticket.paidCost` without calling `refundEscrow`. The missing-hole fallback in `update()` likewise does not refund sealed-hole costs.

### 3.3 Multi-Actor Visuals & Telemetry
* **Vertical Fan-Out:** Co-working units targeting the same hole fan out deterministically around `hole.yNorm` at $\pm 0.018$ normalized spacing clamped inside arena bounds, with angled weld beams and individual circular progress rings.
* **Monotonic Pill Readout:** Hole status badges (e.g., `H+2AI 64%`, `3xAI 50%`, `+$12 2Q`) display `Math.max` of `patchProgress` across active welders rather than the average, preventing the displayed percentage from jumping backward when newly dispatched reinforcements arrive at `0%`.
* **Supervision Polish:** Active Human + AI co-welds draw glowing cyan-to-violet Bezier synergy arcs, display a `SUPERVISED` tag above the hole, tint supervised AI bot outlines/weld beams cyan (`#00f5d4`), dampen AI aperture jitter from `0.004` to `0.0015`, and spawn `'SUPERVISED SEAL!'` (`#00f5d4`) or `'REVIEWED -50%'` (`#b5ff2b`).

---

## 4. Human Attrition, Arkanoid Shield & Manual Recall

### 4.1 Linear Human Attrition (`HUMAN_ATTRITION_CONFIG`)
* **Design Decision (Simplicity over Consecutive Strain):** During v2 planning, a consecutive zero-rest strain multiplier was considered and **intentionally rejected** in favor of clean, predictable linear stamina mechanics.
* **Recovery:** `18.0 HP/s` continuously while idle at Home Base (and during Burnout recharge).
* **Drain:** $\frac{1}{3}$ of recovery rate (`6.0 HP/s` baseline), scaled by difficulty ($0.75\times$ Easy, $1.0\times$ Medium, $1.35\times$ Hard), applied only while actively `'patching'`.
* **Burnout Lockout:** Hitting `0 HP` mid-weld triggers `triggerMidWeldBurnout`, aborting the weld and sending the Human home (`returning_burnout` $\to$ `burned_out`), locked out from all dispatches and shield duty until recharged back to `100% HP`.

### 4.2 Arkanoid Core Shield Paddle
* Positioned at $x = 0.916$, tracking vertical mouse/touch input (gated strictly to `gameMode === 'playing'` as of v3.4).
* Tethered dynamically to the healthiest idle Human at Base with $\text{HP} \ge 3.0$.
* Paddle height scales linearly with that Human's HP up to $24\%$ of arena height at `100% HP`.
* Intercepting a breached projectile vaporizes it (`+1` save counter) and subtracts $90\%$ of that Human's remaining HP (triggering Burnout if HP falls below `3.0`).

### 4.3 Secondary Action Routing & Manual Recall (v3.3)
Manual recall was added specifically to create tactical agency around pulling a Human back to Home Base to restore an offline Core Shield during inner-wall emergencies, and to establish full mobile/touch parity.
* **`Shift + Left-Click` on any hole:** Always forces **Alt-Unit Dispatch**, even when workers or tickets exist.
* **Secondary Action (`Right-Click`, `~380ms` Touch Long-Press, or Left-Click in `RECALL / CANCEL` mode `[R]`/`[X]`):**
  * **Untouched Hole:** Right-Click / Long-Press performs Alt-Unit Dispatch; `RECALL / CANCEL` mode safely no-ops with feedback so players never accidentally buy a repair while trying to cancel.
  * **Occupied / Queued Hole:**
    1. **LIFO Queue Cancel (100% Refund):** If `hole.queueTickets.length > 0`, pops the newest ticket, refunds `100%` of `ticket.paidCost` via `refundEscrow(..., 'CANCELED')`, recomputes `hole.cost`, and plays `audio.playCancel()`.
    2. **Active Worker Recall (No Refund):** Otherwise recalls one active unit—**prioritizing an assigned Human first** (for Core Shield recovery), else the most recently assigned AI Bot.
* **Recall Behavior:** Transitions unit to `'returning'`, clears `targetWallId`/`targetHoleId`, forfeits `def.paidCost` (`0`), plays `audio.playCancel()`, and spawns `'RECALLED'` (`#ffbe0b`). If the recalled unit was an actively `'patching'` Human, partial closure is preserved via:
  $$\text{logicalSizeNorm} = \min\Big(\text{logicalSizeNorm},\; \max\big(0.5 \cdot \text{MIN\_HOLE\_NORM},\; \text{logicalSizeNorm} \cdot (1 - \text{patchProgress})\big)\Big)$$
  (Guaranteed never to enlarge the hole, unlike Burnout.)
* **Direct Recall:** Active `#roster-strip` pills (`x` badge) and `'moving'` defender sprites in open arena space can be clicked/tapped directly to recall that specific unit.

---

## 5. Physics, Attacker AI & Structural Bug Fixes

* **Sweeping Radar Cone:** Decoupled `SCANNING` angle sweep from the narrowed precision cone so late-game upgrades never blind ARTEX to top/bottom Wall 1 holes. Footholds similarly sweep Wall $n+1$ when that wall has 0 holes.
* **Top/Bottom Ceiling & Floor Ricochets (v3.4):** Replaced vertical out-of-bounds despawning (`b.yNorm < -0.06 || b.yNorm > 1.06`) with clean reflections off the top and bottom neon containment rails (`minY = ballRadiusNormY`, `maxY = 1 - ballRadiusNormY`), spawning 3-particle `#00bbf9` sparks and clamping rendered ball/trail geometry inside `[r.top, r.bottom]`. Horizontal cleanup remains at `b.xNorm < -0.05 || b.xNorm > 1.05`.
* **Anti-Exploit Wall Deployment (v3.4, Bug #6 Fix):** Previously, newly purchased walls spawned at `HOME_BASE_X_NORM - 0.03` and slid leftward, retroactively intercepting mid-flight balls that had already breached the old innermost wall ("panic-buy projectile deletion"). In v3.4, `addWall(st, true)` snaps purchased walls directly to `wall.targetXNorm` (`flash = 1.0`) and pre-populates `wall.id` into `b.passedWallIds` for any ball that already breached `prevInnerWall` or already has `b.xNorm >= wall.targetXNorm`.
* **Modal & Menu Hygiene (v3.4, Bug #1 Fix):** Explicitly hides `#cve-banner` on `btnMenu`, gates `pointer.yNorm`/`pointer.hovered` updates behind `gameMode === 'playing'`, and resets to a fresh state via `resetToStartMenu()` + `syncHUD(true)` on menu transitions and difficulty selection while in the menu.

---

## 6. Confirmed Intended Gameplay Invariants (DO NOT "FIX")

During the v2 code audit, three subtle behaviors were flagged as potential bugs and **explicitly confirmed by the game designer as intended gameplay mechanics**. They were deliberately preserved through the v3.1–v3.4 refactors and must remain intact:

1. **Mid-Weld Human Burnout Cost Penalty:**
   * *Behavior:* When a Human hits `0 HP` mid-weld (`triggerMidWeldBurnout`), their `paidCost` is **not refunded**, and `hole.cost` is recomputed in full from the remaining `hole.logicalSizeNorm`.
   * *Why it is intentional:* Acts as a meaningful economic punishment for overworking a fatigued engineer into burnout rather than letting them recover at Base or recalling them early.
2. **Mid-Weld Human Burnout Minimum Size Floor (`MIN_HOLE_NORM * 0.75`):**
   * *Behavior:* On Human burnout, remaining hole size is clamped via `Math.max(MIN_HOLE_NORM * 0.75, hole.logicalSizeNorm * (1 - def.patchProgress))` (while leaving any co-working AI Bots undisturbed). Even if a Human collapses at `95%` progress, the unstable weld snaps slightly back open to `0.75 * MIN_HOLE_NORM`.
   * *Why it is intentional:* Represents a failed, collapsed last-second weld under exhaustion—ensuring burnout always leaves a real, clickable, breachable vulnerability that requires follow-up triage. (Note: voluntary Manual Recall uses a gentler `Math.min(logicalSizeNorm, Math.max(MIN_HOLE_NORM * 0.5, ...))` that never enlarges the hole.)
3. **Live Collision Hitbox Shrinkage During Active Welds (Including AI Welds):**
   * *Behavior:* Ball collision checks read `hole.currentSizeNorm` directly, which is recomputed every frame from `hole.logicalSizeNorm` multiplied by live active-welder factors: $(1 - \text{human.patchProgress})$ for an active Human, and $(1 - \text{ai.patchProgress} \cdot 0.5)$ for each active AI Bot (plus subtle sinusoidal jitter—`0.004` unsupervised, `0.0015` supervised—floored at `0.018` if only AI Bots are welding).
   * *Why it is intentional:* Even if an unsupervised AI Bot ultimately rolls a $+40\%$ regression on completion, actively welding physically narrows the gap *while* the unit is on-site, creating tense micro-blocking plays and dramatic snap-backs on regression.

---

## 7. Procedural Audio & Future Background Music Notes

### Current Implementation (`RetroAudio`)
The game uses a zero-asset Web Audio API synthesizer (`RetroAudio`) generating distinct audio cues using oscillators and filtered noise buffers:
* **Human Engineers:** Warm radio dispatch tone, rising plasma-torch sizzle + hum during welding, major-triad completion chord.
* **AI Bots:** Crisp high-tech dispatch blips, quantized neural-stream micro-chirps during welding, crystalline harmonic shimmer on clean seals, harsh regression alarm on $M = 1.4$.
* **v3.2+ Additions:** Custom procedural routines for supervised clean seals (`playSupervisedClean`), supervised partial closures (`playSupervisedPartial`), escrow rate refunds (`playEscrowRefund`), and cancellations/recalls (`playCancel`).

### Background Music Design (Planned / Optional Enhancement)
During v2/v3 planning, AI-generated instrumental background tracks were designed and generated externally, though **not yet embedded** in v3.4 in order to preserve the zero-dependency single-file footprint:
* **Main Loop:** 128 BPM retro-futuristic darksynth / cyberpunk arcade instrumental (tight upper-frequency headroom so procedural welding/alarm SFX stay crisp).
* **Start Menu / Briefing:** 92 BPM moody cyberpunk synthwave ambient instrumental.
* **Optional Overdrive Variant:** 142 BPM industrial darksynth boss track for ARTEX Overdrive or post-3-minute runs.
* **Recommended Integration Pattern:** If audio assets are later wired in, use a 1.5s–2.0s Web Audio crossfade at loop boundaries and duck music gain to `0.25–0.35` beneath `RetroAudio`.