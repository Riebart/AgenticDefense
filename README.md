# AgenticDefense

Refer to the [New Player Guide](./NEW_PLAYER_GUIDE.md) to learn about the key mechanics, and then [start playing](https://riebart.github.io/AgenticDefense/)!

## What it is

A zero-dependency, single-file HTML5 Canvas retro cyber-arcade endurance game pitting a human-directed blue-team defense against an escalating, autonomous 2026-era AI attacker (**ARTEX + REA**).

It is half Pong, half Missile Defense, half Arkanoid, and half Space Invaders, styled like Super Laser Racer.

It is inspired by developers in modern (2026Q4) cybersecurity triage, you manage a shrinking security budget, deploy layered security controls, balance reliable-but-exhaustible **Human Engineers** against cheap-but-unpredictable **AI Bots**, supervise repairs of vulnerabilities, and manually catch last-ditch breaches with a cursor-tracked **Core Shield Paddle** (Pong-style!).

## Why does it exist

A little web game to try to communicate how the exchange rate on attack and defense is changing in 2026 as a result of AI. Attackers rapidly get more effective, and defense remains challenging and labour intensive.

This was built for a few reasons:

- Gemini 4 Neon and Carbon are brand new, and I'm was/am (depending on when you're reading this) to see how effective they are in the web interface. The vast majority of my AI usage is in the web interface, and I'm curious to see how far I can push it.
- Working in security in late 2026 sucks. The defense tooling isn't evolving nearly as rapidly as red-team tooling, and deploying it effectively in an enterprise is vastly harder, slower, and more nuanced. I wanted a way to be able to demonstrate and communicate this in an interactive way.

### Notes on development

- All development was done in [gemini.google.com](https://gemini.google.com) web chat, with Canvas enabled, using Gemini 4 Carbon and Neon.
- The initial prompt was pretty straight forward, and the initial version was damn near a one-shot. Not bad.
- Followup versions quickly blew out the context in a chat, and so a new chat was used for each new version. Starting with v3.x, the commits contain the prompt given to Neon in teh commit message.
  - Once the changes were made, I gave the same prompt to Carbon (as the size grew, I had to use Carbon Medium or Carbon Low):

  ```
  Look over the changes that Neon made, and confirm that not only did it implement the prompt correctly, but it did not introduce regressions or bugs.
  ```

And that's it!

---

## Quick Start

Because the entire game—layout, neon CRT styling, simulation engine, and procedural Web Audio synthesizer—lives inside a single self-contained HTML file, there is **no build step, bundler, or server required**:

1. Download or clone the repository.
2. Open `ai_hacker_vs_ai_defender_v3_4.html` directly in any modern desktop or mobile browser (Chrome, Firefox, Safari, Edge).
3. Select a difficulty (**Easy**, **Medium**, or **Hard**) and defend the Protected Core as long as you can.

> **Endurance Mode:** Defenders never "win." Vulnerabilities will keep emerging and the attacker will keep escalating until a projectile breaches your innermost firewall, slips past your Core Shield, and hits the Protected Core. Your personal best survival time per difficulty is saved automatically in `localStorage`.

---

## How to Play

### The Arena
Play unfolds horizontally across a neon containment arena:
* **Far Left (ARTEX Attacker):** Fires volleys of exploit projectiles rightward. Projectiles **ricochet cleanly off the top and bottom neon rails**, are destroyed when hitting solid firewall segments, and **re-shoot** toward the best open hole on the next wall whenever they pass through a breach.
* **Center (Layered Firewalls):** You start with **2 firewalls** (each spawning with 2 to 3 random holes) and can purchase up to **8 walls**. Newly purchased walls deploy at the back (innermost layer) as a fresh last line of defense—and spawn with their own fresh vulnerabilities.
* **Far Right (Home Base, Core Shield & Protected Core):** Defenders launch from and must return to Home Base before accepting another assignment. In front of the Protected Core sits your cursor-controlled **Arkanoid Core Shield Paddle**.

### Threat Model: 2026 ARTEX + REA Attacker
The attacker is not a dumb turret—it adapts to your defensive posture:
* **Sweeping Radar Scan (`SCANNING`):** Sweeps continuously across 100% of Wall 1's vertical surface so narrowed late-game cones still discover top and bottom vulnerabilities.
* **Target Lock-On (`LOCKED`):** As soon as a projectile breaches Wall 1, ARTEX locks onto that hole at $\frac{1}{3}$ normal spread and $1.4\times$ burst fire rate until sealed. Upgrades unlock multi-agent parallel locks (up to 4 simultaneous targets), additional pellets per volley, and tighter spread cones.
* **Fuzzing Overdrive (`OVERDRIVE`):** Sealing Wall 1 completely does **not** let you coast. With 0 open holes on Wall 1, ARTEX enters Overdrive, tripling ($3\times$) spontaneous vulnerability discovery specifically on Wall 1 and tripling REA charge speed.
* **Persistent Web-Shell Footholds:** Once an outer-wall hole lets 2 projectiles through (3 on Easy), ARTEX stages a glowing mini-turret inside that hole that independently probes the next inner wall until the hole is sealed.
* **REA Exploit Porting:** Blocking shots and passing time charge the *Reverse Engineer Anything* (REA) meter. When full, REA mirrors an outer hole's Y-coordinate onto an inner wall (or widens an overlapping inner hole) to carve a straight kill corridor to the Core.
* **0-Day / Supply-Chain CVE Waves:** Telegraphed by a 3.0-second warning banner, CVE waves simultaneously punch a new hole into **every** wall.
* **Core Homing:** Any projectile that breaches the innermost firewall locks onto the Protected Core.

### Defense Roster & Co-Welding

All units must **return to Home Base** after finishing or aborting a job before they can be dispatched again. You can assign **at most 1 Human** (en route, welding, or queued) and **any number of AI Bots** to the same breach simultaneously.

| Unit | Base Cost & Scaling | Breach Fix Cost | Speed & Base Weld Time | Reliability & Risk |
| :--- | :--- | :--- | :--- | :--- |
| **Human Engineer** | `` `$50` `` base, $4.0\times$ scaling | $1.0\times$ baseline (min `` `$5` ``) | $1.0\times$ speed, `3.0s` base weld | **100% Clean Seal.** Drains stamina while welding; burns out at `0 HP` and powers the Core Shield while idle at Base. |
| **AI Bot** | `` `$25` `` base, $1.2\times$ scaling | $0.15\times$ baseline (min `` `$1` ``) | $1.22\times$ speed, `1.5s` base weld | **No burnout, RNG outcome:** $25\%$ Clean ($0\times$), $50\%$ Partial ($0.5\times$), $25\%$ Hallucinated Regression ($1.4\times$ wider). |

#### Human-in-the-Loop Synergy
If an AI Bot completes a weld on a hole **while a Human Engineer is actively welding** that exact same hole, human code review eliminates hallucinations:
* **Supervised AI Roll:** **$50\%$ Clean Seal** ($M = 0$) and **$50\%$ Partial Closure** ($M = 0.5$) — **$0\%$ Regression**.
* Visually indicated by glowing cyan-to-violet Bezier synergy arcs, a `SUPERVISED` badge, and dampened weld jitter.

#### Human Attrition & The Arkanoid Core Shield
* **Stamina & Burnout:** Humans continuously recover `18.0 HP/s` while idle at Home Base and drain stamina at $\frac{1}{3}$ their recovery rate (`6.0 HP/s` on Medium, scaled by difficulty) while welding. Larger holes take longer to weld ($0.6\times$ to $2.2\times$ base time) and drain proportionally more HP. Hitting `0 HP` mid-weld aborts the repair and sends the Human home into a **BURNOUT** lockout until recharged back to `100% HP`.
* **Last-Ditch Core Shield:** Tracks your vertical mouse/touch position in front of the Core. It is powered automatically by your **healthiest idle Human at Base** ($\text{HP} \ge 3.0$), with paddle height proportional to their HP (up to $24\%$ of arena height at `100% HP`). If all Humans are deployed or burned out, the shield goes **OFFLINE**.
* **Emergency Catch Penalty:** Blocking a Core-bound projectile manually vaporizes the shot, but costs **$90\%$ of that Human's remaining HP** (triggering burnout if HP drops below `3.0`).

### Economy & Cashflow
* **Starting State:** 2 walls, 1 Human Engineer (`H-1`), and `` `$50` ``.
* **Wall Cost Factor:** Repairing breaches gets exponentially more expensive deeper inside your infrastructure: $1.0\times$ on Wall 1, $1.5\times$ on Wall 2, $2.25\times$ on Wall 3, and $1.5^{\text{wallIndex}}$ thereafter.
* **Upkeep & Breach Drain:** Extra walls beyond your initial 2 cost `` `-$1.50/s` `` in infrastructure upkeep. Every unpatched open hole (with 0 units actively welding it) slowly widens and drains `` `-$0.45/s` `` in incident noise. Net income is always floored at `` `+$2.00/s` ``.
* **Live Telemetry:** Hover over (or tap on mobile) the gold **Budget/Income** chip in the top HUD to inspect your real-time Base Income, Firewall Upkeep, Open Breach Drain, Floor Clamp status, and Net Income.
* **Smart Escrow:** In `AUTO (H 1ST)` or `NEAREST` mode, queueing onto busy units escrows the $1.0\times$ Human rate; if an AI Bot claims the ticket first, the $0.85\times$ price difference is immediately refunded (`+$X AI RATE`). If you can only afford the $0.15\times$ AI rate and own an AI Bot, the ticket automatically queues for AI.
* **Cost Forfeiture on Clean Seal:** When multiple units target a hole and any unit cleanly seals it, all other co-working units return home immediately and remaining queued tickets on that hole are cleared—**already-spent fees are forfeited** (not refunded).

---

## Difficulty Scaling

| Parameter | Easy | Medium (Baseline) | Hard |
| :--- | :--- | :--- | :--- |
| **Base Income** | `` `+$15.00/s` `` | `` `+$10.00/s` `` | `` `+$7.00/s` `` |
| **Spontaneous Hole Cadence** | Every `24s` | Every `18s` | Every `14s` |
| **Attacker Upgrade Cadence** | Every `18s` | Every `15s` | Every `12s` |
| **Fire Cooldown Decay** | $0.75\%/\text{s}$ | $1.00\%/\text{s}$ | $1.25\%/\text{s}$ |
| **Web-Shell Foothold Threshold** | `3` breaches | `2` breaches | `2` breaches |
| **Human Weld Stamina Drain** | $0.75\times$ (`4.5 HP/s`) | $1.00\times$ (`6.0 HP/s`) | $1.35\times$ (`8.1 HP/s`) |

---

## Controls

### Desktop Controls
| Input | Action |
| :--- | :--- |
| **Move Mouse (Y-Axis)** | Aim the Arkanoid Core Shield Paddle |
| **Left-Click Hole** | Dispatch or queue a defender using the active dispatch mode |
| **`Shift` + Left-Click Hole** | Force **Alt-Unit Dispatch** (even on holes with active workers or queued tickets) |
| **Right-Click Untouched Hole** | Perform **Alt-Unit Dispatch** |
| **Right-Click Occupied/Queued Hole** | **1)** Cancel newest queued ticket (LIFO, **100% refund**); else **2)** Recall 1 active unit (prioritizing Human first, **no refund**) |
| **Click Roster Pill (`x` badge)** | Immediately recall that exact moving or patching defender |
| **Click Moving Defender Sprite** | Immediately recall that moving defender (when no hole is under cursor) |
| **`W`** | Buy & deploy a new backline Firewall (starts at `` `$100` ``, $1.75\times$ scaling, max 8) |
| **`D` or `H`** | Hire a new Human Engineer (starts at `` `$50` ``, $4.0\times$ scaling) |
| **`A`** | Purchase a new AI Bot (starts at `` `$25` ``, $1.2\times$ scaling) |
| **`TAB`** | Cycle Dispatch Mode (`AUTO (H 1ST)` / `NEAREST` / `HUMAN ONLY` / `AI BOT ONLY`) |
| **`R` or `X`** | Toggle `RECALL / CANCEL` mode |
| **`SPACE`** | Pause / Resume |
| **`M`** | Mute / Unmute procedural Web Audio SFX |

### Mobile & Touch Controls
* **Drag / Touch Y-Position:** Moves the Arkanoid Core Shield Paddle.
* **Tap Hole:** Dispatches or queues a defender (or cancels/recalls when `RECALL / CANCEL` mode is toggled on).
* **Long-Press Hole (~380ms):** Triggers the secondary action (Alt-Unit Dispatch on untouched holes; Cancel Queue / Recall Worker on occupied holes). Moving more than `12px` cancels the long-press.
* **Tap Roster Pill / Moving Sprite:** Directly recalls the selected defender without leaving standard dispatch mode.
* **Tap Gold Budget Chip:** Toggles the live Economic Breakdown telemetry popover (tap outside to dismiss).

---

## Documentation Index

* **[`IMPLEMENTATION_DETAILS.md`](./IMPLEMENTATION_DETAILS.md)** — Complete engineering specification: normalized coordinate invariants, exact mathematical formulas, multi-actor state model, confirmed intentional gameplay behaviors, design evolution from v1 to v3.4, and background music design notes.
* **[`AGENTS.md`](./AGENTS.md)** — Contributor and AI coding agent manual: architectural constraints, "Do Not Fix" intentional behaviors, known minor UI/edge-case quirks from code reviews, and single-file LLM workflow best practices.

---

## Version History Summary

* **Prototype & 2026 ARTEX Edition:** Core horizontal shotgun-vs-wall endurance loop, ARTEX Lock-On/Overdrive/Footholds/REA/CVE waves, sweeping radar cone, Human vs. AI defenders, and mandatory Home Base return trips.
* **Definitive Edition v1:** Unified two parallel branches into a normalized `[0, 1]` coordinate engine with swept anti-tunneling collision, neighbor-clamped hole growth, FIFO job queueing, and exact AI regression math.
* **Definitive Edition v2:** Added procedural Human vs. AI repair audio (`RetroAudio`), hole-size-scaled weld times, continuous Human stamina recovery/burnout, and the cursor-tracking Arkanoid Core Shield Paddle.
* **Definitive Edition v3.1:** Multi-Actor Hole Dispatch refactor (`logicalSizeNorm` vs. `currentSizeNorm`, per-defender weld state, `queueTickets`, multiplicative closure math, cost forfeiture, vertical fan-out).
* **Definitive Edition v3.2:** Split purchase ladders ($4.0\times$ Human / $1.2\times$ AI), $0.15\times$ AI repair pricing with smart queue escrow refunds (`planHoleAction`), and Human-in-the-Loop welding synergy.
* **Definitive Edition v3.3:** Full Manual Recall / Queue Cancel routing (`Shift+Click`, Right-Click, `RECALL / CANCEL` mode, interactive roster pills, direct sprite recall, 380ms touch long-press).
* **Definitive Edition v3.4:** Top/bottom neon rail projectile ricochets, live Economic Breakdown Tooltip, menu/pointer/CVE-banner bleed fixes, and panic-buy wall projectile exemption.
