# AgenticDefense: New Player Guide

Open `index.html`, choose a difficulty, and defend the Protected Core for as long as you can. You start with two walls, one Human Engineer, and $50. Click or tap a hole to assign a repair. Move your mouse or drag vertically to aim the Core Shield. Dispatching your only Human takes that shield offline until an eligible Human is back at Base.

## 1. Defender mechanics and controls

### Walls and purchases
- **In the game:** Solid wall segments stop shots. You start with two walls and can buy up to eight. The first extra wall costs $100; each purchase raises the next price by 1.75×. New walls go behind the existing walls, arrive with holes, and do not stop shots that already passed the previous innermost wall. Each extra wall costs $1.50/s in upkeep. The same-sized hole costs 1.5× more to repair for each layer farther in.
- **In real life:** Defense in depth combines controls such as network segmentation, identity checks, and application allowlisting.
- **Why it works this way:** Another layer buys time, but implementing and maintaining it takes work. Allowlisting, for example, can block unwanted software while adding approval and change-management overhead. The game compresses those costs into prices, upkeep, and new holes.

### Human Engineers and AI Bots
- **In the game:** Humans cleanly seal any hole if they finish the weld. Bots travel and weld faster, cost about 15% of the Human repair fee, and don't burn out. An unsupervised Bot has a 25% chance to seal, 50% to halve the hole, and 25% to widen it by up to 40%. Base weld times are 3 seconds for Humans and 1.5 seconds for Bots; bigger holes take longer. The first extra Human costs $50 and the first Bot $25; subsequent prices scale by 4× and 1.2× respectively.
- **In real life:** Engineers bring judgment and accountability; automated remediation can handle work quickly but sometimes makes incomplete or incorrect changes.
- **Why it works this way:** Bots let you cover more ground on a limited budget, while Humans give you a predictable result if they have enough stamina to finish. The odds and prices are game balance, not real-world reliability estimates.

### Dispatch, travel, and queues
- **In the game:** Click or tap a hole to send an eligible idle unit or pay to queue a job when the right workers are busy. Cycle between `AUTO (H 1ST)`, `NEAREST`, `HUMAN ONLY`, and `AI BOT ONLY`. `AUTO` prefers Humans; `NEAREST` prioritizes proximity; the two `ONLY` modes restrict unit type. Each hole can have at most one Human assigned, alongside multiple Bots. Workers must return to Base before taking another job. A worker en route or queued is not yet repairing the hole.
- **In real life:** Incident queues assign work by availability, skills, and priority; responders need time to pick up and hand off jobs.
- **Why it works this way:** Assigning a job is not the same as containing it. Travel and return time make it worth deciding which breach needs attention first.

### Co-welding and supervision/Human-In-The-Loop
- **In the game:** A hole actually gets harder for shots to pass through while workers are welding, even if an AI repair eventually widens it. A Bot finishing while a Human is actively welding the same hole has a 50% chance to seal it, a 50% chance to halve it, and no chance to widen it. Look for `SUPERVISED`; a Human still traveling or queued does not count. A partial fix changes the remaining hole and other workers continue. A clean seal sends all co-workers home and clears queued jobs without refunds. The badge percentage tracks the furthest-along weld, not overall closure.
- **In real life:** Temporary containment can reduce exposure before a permanent fix ships, and human-in-the-loop AI-assisted workflows can catch errors made by agents or non-deterministic systems.
- **Why it works this way:** A fast Bot can buy time, but coordinating its finish with active Human review trades scarce attention for a safer outcome. Sending redundant workers costs money even if they never finish.

### Human stamina, burnout, and the Core Shield
- **In the game:** Humans recover 18 HP/s while idle at Base and spend stamina only while welding (6 HP/s on Medium). At zero HP the Human aborts, returns to Base, and can't work or power the shield until fully recovered. Burnout does not refund the fee and can reopen a nearly sealed hole slightly. The healthiest eligible idle Human at Base powers the shield (minimum 3 HP). More HP means a taller shield. Catching a shot costs 90% of that Human's remaining HP and triggers burnout if they drop below 3 HP.
- **In real life:** Teams balance scheduled remediation with keeping somebody available for emergency response. Difficult incidents can consume that reserve quickly.
- **Why it works this way:** Sending your last available Human out removes your fallback. Recalling one can help restore it, but only after the worker gets home. One successful save can leave the shield much smaller or offline.

### Recall, cancellation, and fees
- **In the game:** On an occupied hole, the secondary action cancels the newest unclaimed ticket first and refunds its full fee. If there's no ticket, it recalls one worker, Human first, without refund. To recall a specific worker, use their roster pill or select their moving sprite away from a hole. Recalling a welding Human preserves partial progress without widening the hole. On an untouched hole, right-click or long-press requests the alternate unit; Recall/Cancel mode does nothing there.
- **In real life:** Canceling work before it begins is different from pulling someone off work already underway.
- **Why it works this way:** You can free up money by canceling a ticket or protect an exhausted engineer by recalling them. Those are different actions with different tradeoffs.

### Budget and payment
- **In the game:** Easy, Medium, and Hard start from $15/s, $10/s, and $7/s in base income. Subtract $1.50/s per extra wall and $0.45/s per hole without an active welder; net income never drops below $2/s. Hover or tap the gold Budget chip to see the breakdown. A flexible queued job can reserve the Human rate; if a Bot claims it, you get the difference back based on the reserved price. If you own a Bot and can only afford the Bot rate, a flexible mode can dispatch or queue a Bot instead. An en-route worker doesn't stop breach drain.
- **In real life:** Security capacity goes toward both maintaining controls and responding to unresolved incidents. Teams may budget for specialist time that a cheaper workflow ultimately saves.
- **Why it works this way:** Buying more walls and neglecting open holes can both squeeze your ability to respond. The income floor keeps you in the game; it doesn't make those choices free.

### Control reference

| Action | Desktop | Touch |
| --- | --- | --- |
| Aim Core Shield | Move mouse vertically | Touch or drag vertically |
| Dispatch or queue | Left-click a hole | Tap a hole |
| Secondary action | Right-click a hole | Long-press a hole for about 380 ms; dragging cancels it |
| Force alternate dispatch on an occupied hole | Shift + left-click | Select the desired unit-only mode, then tap |
| Toggle Recall/Cancel mode | R or X | Use the on-screen mode control |
| Recall a specific unit | Click its roster pill or moving sprite away from a hole | Tap its roster pill or moving sprite away from a hole |
| Cycle dispatch modes | Tab | Use the on-screen dispatch control |
| Buy wall / Human / Bot | W / H or D / A | Use the corresponding purchase button |
| Inspect income | Hover the gold Budget chip | Tap the gold Budget chip |
| Pause / mute | Space / M | Use the on-screen controls |

## 2. Attacker and automatic mechanics

### ARTEX scanning, locks, and escalation
- **In the game:** ARTEX sweeps the entire outer wall. A successful outer-wall breach triggers tighter, faster fire at that hole until it is sealed. Upgrades add shots, narrow spread, and eventually allow up to four locks at once.
- **In real life:** Automated probing can shift from broad discovery to repeated attention on confirmed weaknesses, including several in parallel.
- **Why it works this way:** A hole that has already let shots through becomes more urgent than its size alone suggests. Narrower fire does not make the top or bottom of the wall safe.

### New holes, growth, and Overdrive
- **In the game:** Holes appear on a timer and grow when no one is actively welding them. When the outer wall has no holes, ARTEX enters `OVERDRIVE`: outer-wall hole discovery and REA charge speed triple.
- **In real life:** Configuration drift, changes, and newly discovered flaws can create exposure even after previous issues are resolved.
- **Why it works this way:** A clean perimeter is valuable, but it doesn't end the run or remove the need for a response reserve. The triple rate is a game rule, not a reason to leave a real vulnerability open.

### Footholds, projectile routing, and REA
- **In the game:** After two shots through an eligible hole (three on Easy), a foothold turret can appear there and shoot at the next wall until you seal the hole. Normal shots bounce off the top and bottom rails and retarget after crossing a wall. Time and blocked shots charge REA; when full it can open or widen an inner hole aligned with an outer one. Shots that clear the innermost wall home toward the Core.
- **In real life:** An existing foothold can sustain pressure inside a perimeter, and several individually limited weaknesses can combine into a route to a protected asset.
- **Why it works this way:** Inner defenses matter even when you are handling the perimeter well. A foothold or aligned gaps can demand attention before a larger but less exposed hole. Bouncing and homing are arcade shorthand, not literal network behavior.

### CVE waves, difficulty, and the end of a run
- **In the game:** A CVE wave gives a three-second warning and opens a hole on every wall. Higher difficulty reduces income, speeds up new holes and attacker upgrades, and increases Human stamina drain. One shot hitting the Core ends the run; your best survival time is tracked separately for each difficulty.
- **In real life:** A shared dependency can expose multiple layers at once; a critical asset often matters more than the number of attacks your other controls stopped.
- **Why it works this way:** The warning gives you a moment to preserve cash, workers, or shield capacity. The endurance score measures how long you manage escalating pressure, not how many holes you seal.
