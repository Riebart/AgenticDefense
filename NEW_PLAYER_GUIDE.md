# AgenticDefense: New Player Guide

Open `index.html`, choose a difficulty, and defend the Protected Core for as long as you can. You start with two walls, one Human Engineer, and $50.

## 1. Defender mechanics and controls

<!-- lesson:tutorial-tips-intro -->
### Tutorial tips are over here!
- **In the game:** Tutorial tips appear in the TUTORIAL TIPS button beside SETTINGS at the top of the screen. New tips highlight the button; open it whenever you are ready. Tips never interrupt play.
- **In real life:** Just-in-time guidance is most useful when it is available on demand rather than interrupting active incident response.
- **Why it works this way:** Keeping tips in a queue lets you learn mechanics at natural pauses while preserving control of the run.
<!-- /lesson:tutorial-tips-intro -->

<!-- lesson:buy-wall -->
### Buy a wall
- **In the game:** Solid wall segments stop shots. You start with two walls and can buy up to eight. The first extra wall costs $100; each purchase raises the price of the next wall by 1.75×. New walls go behind (come in as the right-most wall) the existing walls, arrive with holes, and do not stop shots that already passed the previous innermost wall.
- **In real life:** Defense in depth combines controls such as network segmentation, identity checks, and application allowlisting. Deeper, stronger defense is critical to ensuring that compromises do not immediately propagate through the entire environment, however maintaing additional layers and frameworks of defense is expensive, and integrating a new defense layer into an existing complex defense environment is expensive in both implementation and maintenance.
- **Why it works this way:** Another layer buys time, but implementing and maintaining it takes work. Allowlisting, for example, can block unwanted software while adding approval and change-management overhead. The game compresses those costs into prices and new holes.
<!-- /lesson:buy-wall -->

<!-- lesson:buy-human -->
### Buy a Human Engineer
- **In the game:** The first extra Human costs $50, and each later Human costs 4× the previous price. A Human cleanly seals a hole if they finish the weld.
- **In real life:** Experienced security engineers are scarce, expensive to hire, and able to take responsibility for a change.
- **Why it works this way:** The steep price keeps reliable human capacity limited, so buying another engineer is a deliberate investment rather than a routine purchase. The exponential rise in price, while not realistic of the salary/loaded cost of a Security engineer, represents the difficulty with continuing to pull this level of talent and skillset from a specific geography or talent source.
<!-- /lesson:buy-human -->

<!-- lesson:buy-ai -->
### Buy an AI Bot
- **In the game:** The first Bot costs $25, and each later Bot costs 1.2× the previous price. Bots travel and weld faster, cost about 15% of the Human repair fee, and do not burn out. AI bots cannot block anything that passes the last wall of defense.
- **In real life:** Automated remediation can be added more cheaply than specialist headcount, but it still needs oversight. It can run continuously, but will often result in regressions or incomplete remediation as security configurations are typically expressed as dense, machine-readable configurations, where LLMs do not have a lot of tokens to ensure correctness.
- **Why it works this way:** The shallow price ladder makes a swarm affordable. Cost and speed alone do not make an unsupervised result reliable.
<!-- /lesson:buy-ai -->

<!-- lesson:dispatch-basics -->
### Dispatch, travel, and queues
- **In the game:** Click or tap a hole to send an eligible idle unit, or pay to queue a job when the right workers are busy. Cycle between `AUTO (H 1ST)`, `NEAREST`, `HUMAN ONLY`, and `AI BOT ONLY`. Workers must return to Base before taking another job. A worker en route or queued is not yet repairing the hole. Move the mouse or drag vertically to aim the Core Shield.
- **In real life:** Incident queues assign work by availability, skills, and priority; responders need time to pick up and hand off jobs, and finishing response requires documentation and reallocation.
- **Why it works this way:** Assigning a job is not the same as containing it. Travel and return time make it worth deciding which breach needs attention first.
<!-- /lesson:dispatch-basics -->

<!-- lesson:human-ai-supervision -->
### Human supervision (Human-in-the-Loop)
- **In the game:** A Bot finishing while a Human is actively welding the same hole has a 50% chance to seal it, a 50% chance to halve it, and no chance to widen it. Look for `SUPERVISED`. A Human who is traveling, queued, or welding a different hole does not count.
- **In real life:** Human review can catch errors made by agents or other non-deterministic systems before a change is accepted.
- **Why it works this way:** The safer roll requires the Human to be present at the finish, so scarce attention has to be coordinated with the Bot, and often deployed in tandem.
<!-- /lesson:human-ai-supervision -->

<!-- lesson:multi-ai-repair -->
### Co-welding
- **In the game:** A hole gets harder for shots to pass through while workers are welding, even if an AI repair eventually widens it. A partial fix changes the remaining hole and other workers continue. A clean seal sends every co-worker home and clears queued jobs without refunds. The badge percentage tracks the furthest-along weld, not overall closure. Owning more than one Bot allows more than one Bot to be assigned to a hole.
- **In real life:** Temporary containment can reduce exposure before a permanent fix ships, and duplicate work still consumes response capacity.
- **Why it works this way:** Extra workers can narrow a breach sooner, but their outcomes multiply and their fees are not returned if someone else finishes the seal.
<!-- /lesson:multi-ai-repair -->

<!-- lesson:ai-dispatch -->
### AI repair outcomes
- **In the game:** An unsupervised Bot has a 25% chance to seal, 50% to halve the hole, and 25% to widen it by up to 40%. Base weld time is 1.5 seconds, and bigger holes take longer. Use `AI BOT ONLY`, or the alternate dispatch, to send a Bot deliberately.
- **In real life:** Automated remediation can handle work quickly but sometimes makes incomplete or incorrect changes.
- **Why it works this way:** The odds make a Bot useful for coverage while keeping an unsupervised widening possible. They are game balance, not a real-world reliability estimate.
<!-- /lesson:ai-dispatch -->

<!-- lesson:ai-regression -->
### AI regression
- **In the game:** When an unsupervised Bot widens a hole, the repair did not merely fail to finish: the breach is larger than when that Bot started, up to the safe size limit.
- **In real life:** An automated change can introduce a new exposure instead of closing the one it was given.
- **Why it works this way:** The snap wider is visible because active welding had narrowed the hole. Supervision is what removes this outcome, not buying the Bot by itself.
<!-- /lesson:ai-regression -->

<!-- lesson:human-stamina -->
### Human stamina
- **In the game:** Humans recover 18 HP/s while idle at Base and spend stamina only while welding: 6 HP/s on Medium, less on Easy, and more on Hard. Bigger holes take longer and therefore cost more stamina.
- **In real life:** Response work consumes a person's capacity even when the organization has enough tools.
- **Why it works this way:** Stamina changes only during active welding and idle recovery, so you can predict burnout instead of guessing at a hidden fatigue multiplier.
<!-- /lesson:human-stamina -->

<!-- lesson:human-burnout -->
### Human burnout
- **In the game:** At zero HP the Human aborts, returns to Base, and cannot work or power the shield until fully recovered. Welding burnout does not refund the fee and can reopen a nearly sealed hole slightly. A shield catch can also cause burnout, but that does not itself change a hole.
- **In real life:** Exhausting the last available responder removes both the planned fix and the emergency reserve.
- **Why it works this way:** Burnout is harsher than choosing to recall someone early, so waiting until zero HP has a repair and availability cost.
<!-- /lesson:human-burnout -->

<!-- lesson:core-shield -->
### Core Shield
- **In the game:** The healthiest eligible idle Human at Base powers the shield, with a minimum of 3 HP. More HP means a taller shield, up to 24% of the arena. Catching a shot costs 90% of that Human's remaining HP. Dispatching your only eligible Human takes the shield offline until a Human is eligible at Base again.
- **In real life:** Teams balance scheduled remediation with keeping somebody available for emergency response.
- **Why it works this way:** The shield is not a separate building. It is the remaining capacity of a Human who is not already committed, and one save can consume most of that reserve.
<!-- /lesson:core-shield -->

<!-- lesson:queue-cancel -->
### Cancel a queued ticket
- **In the game:** On an occupied hole, the secondary action cancels the newest unclaimed ticket first and refunds its full fee. Recall/Cancel mode does nothing on an untouched hole.
- **In real life:** Work that has not started can usually be taken out of a queue without the cost of interrupting someone already doing it.
- **Why it works this way:** The full refund applies only to an unclaimed ticket, and the newest ticket is removed first so the control matches what you most recently requested.
<!-- /lesson:queue-cancel -->

<!-- lesson:worker-recall -->
### Recall a worker
- **In the game:** If an occupied hole has no queued ticket, the secondary action recalls one worker, Human first, without a refund. To recall a specific worker, use their roster pill or select their moving sprite away from a hole. Recalling a welding Human preserves partial progress without widening the hole.
- **In real life:** Pulling someone off work already underway is different from canceling a request before it begins.
- **Why it works this way:** You can recover a Human for the shield or stop an exhausted weld, but the spent fee is not returned and the partial repair remains only as far as it got.
<!-- /lesson:worker-recall -->

<!-- lesson:queue-escrow -->
### Escrow and budget fallback
- **In the game:** A flexible queued job can reserve the Human rate. If a Bot claims it, you get the difference back based on the reserved price. If you own a Bot and can only afford the Bot rate, a flexible mode can dispatch or queue a Bot instead.
- **In real life:** Teams may budget for specialist time that a cheaper workflow ultimately handles.
- **Why it works this way:** The reservation uses the price at the time you queue, so a later hole change does not rewrite the refund. A unit-only mode does not silently switch types.
<!-- /lesson:queue-escrow -->

<!-- lesson:budget-breakdown -->
### Budget and repair depth
- **In the game:** Easy, Medium, and Hard start from $15/s, $10/s, and $7/s. Subtract $1.50/s per extra wall and $0.45/s per hole without an active welder. Net income never drops below $2/s. The same-sized hole costs 1.5× more to repair for each layer farther in. Hover or tap the gold Budget chip to see the breakdown. An en-route worker does not stop breach drain.
- **In real life:** Security capacity goes toward both maintaining controls and responding to unresolved incidents.
- **Why it works this way:** Buying more walls and neglecting open holes can both squeeze your ability to respond. The income floor keeps you in the game; it does not make those choices free.
<!-- /lesson:budget-breakdown -->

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

<!-- lesson:artex-scan -->
### ARTEX scanning
- **In the game:** ARTEX sweeps the entire outer wall. Narrower firing later does not stop that sweep from covering the top and bottom.
- **In real life:** Automated probing starts with broad discovery rather than only the weaknesses you already know about.
- **Why it works this way:** A more precise attack does not make an untouched edge of the perimeter safe.
<!-- /lesson:artex-scan -->

<!-- lesson:artex-lock -->
### ARTEX lock
- **In the game:** A successful outer-wall breach triggers tighter, faster fire at that hole until it is sealed.
- **In real life:** Automated probing can shift from broad discovery to repeated attention on a confirmed weakness.
- **Why it works this way:** A hole that has already let shots through becomes more urgent than its size alone suggests.
<!-- /lesson:artex-lock -->

<!-- lesson:artex-upgrade -->
### Attacker upgrades
- **In the game:** Upgrades add shots and narrow spread. Higher difficulty applies attacker upgrades sooner.
- **In real life:** Offensive tooling can improve on its own cadence rather than waiting for a defender to make a mistake.
- **Why it works this way:** The escalation is time-based, so surviving longer means facing a stronger attacker even if your own choices stay the same.
<!-- /lesson:artex-upgrade -->

<!-- lesson:artex-multi-lock -->
### Multiple locks
- **In the game:** Later upgrades allow ARTEX to lock up to four targets at once. Unlocked capacity does nothing until more than one lock is actually active.
- **In real life:** Automated attention can be applied to several confirmed weaknesses in parallel.
- **Why it works this way:** The lesson belongs to the moment multiple locks exist, not to the moment the game could theoretically support them.
<!-- /lesson:artex-multi-lock -->

<!-- lesson:breach-emergence -->
### New holes and growth
- **In the game:** After the opening setup, holes appear on a timer and grow when no one is actively welding them. A hole opened by a CVE wave is a separate event.
- **In real life:** Configuration drift, changes, and newly discovered flaws can create exposure even after previous issues are resolved.
- **Why it works this way:** An ignored breach does not stay the size it was found, and travel toward it does not count as containment.
<!-- /lesson:breach-emergence -->

<!-- lesson:artex-overdrive -->
### Overdrive
- **In the game:** When the outer wall has no holes, ARTEX enters `OVERDRIVE`: outer-wall hole discovery and REA charge speed triple.
- **In real life:** Closing the currently known perimeter findings can concentrate further discovery effort there.
- **Why it works this way:** A clean perimeter is valuable, but it does not end the run or remove the need for a response reserve. The triple rate is a game rule, not a reason to leave a real vulnerability open.
<!-- /lesson:artex-overdrive -->

<!-- lesson:foothold -->
### Footholds
- **In the game:** After two shots through an eligible hole, or three on Easy, a foothold turret can appear there and shoot at the next wall until you seal the hole.
- **In real life:** An existing foothold can sustain pressure inside a perimeter.
- **Why it works this way:** Sealing the hole removes the foothold. Deflecting its shots does not.
<!-- /lesson:foothold -->

<!-- lesson:projectile-routing -->
### Projectile routing
- **In the game:** Normal shots bounce off the top and bottom rails and retarget after crossing a wall. This is arcade routing, not a literal network path.
- **In real life:** Pressure that gets past one boundary can be redirected toward the next exposed weakness.
- **Why it works this way:** A shot that misses or crosses a wall can remain dangerous instead of disappearing at the edge of the arena.
<!-- /lesson:projectile-routing -->

<!-- lesson:rea-porting -->
### REA porting
- **In the game:** Time and blocked shots charge REA. When the effect is applied, it can open or widen an inner hole aligned with an outer one. A full meter by itself is not yet that effect.
- **In real life:** Several individually limited weaknesses can combine into a route toward a protected asset.
- **Why it works this way:** Inner defenses matter even when you are handling the perimeter well. Alignment can demand attention before a larger but less exposed hole.
<!-- /lesson:rea-porting -->

<!-- lesson:cve-wave -->
### CVE wave
- **In the game:** A CVE wave gives a three-second warning and then opens a hole on every wall. The warning is the moment to preserve cash, workers, or shield capacity.
- **In real life:** A shared dependency can expose multiple layers at once.
- **Why it works this way:** Defense in depth does not stop a systemic shock. It determines whether you have capacity left when every layer is exposed together.
<!-- /lesson:cve-wave -->

<!-- lesson:core-homing -->
### Core homing and the end of a run
- **In the game:** Shots that clear the innermost wall home toward the Core. One shot hitting the Core ends the run. Your best survival time is tracked separately for each difficulty. Higher difficulty also reduces income and increases Human stamina drain.
- **In real life:** A critical asset matters more than the number of attacks your other controls stopped.
- **Why it works this way:** The endurance score measures how long you manage escalating pressure, not how many holes you seal. A Core hit takes precedence over any tutorial still waiting to be shown.
<!-- /lesson:core-homing -->

<!-- lesson:auto-graphics-scale -->
### Automatic Graphics Scaling
- **In the game:** The game has automatically scaled graphics settings lower for your hardware, and you may notice some visual impacts. You can change this in the settings button at the top.
- **In real life:** Real-time graphics engines use dynamic resolution scaling to keep frame pacing and input response smooth on integrated or thermally constrained GPUs.
- **Why it works this way:** Dropping the canvas scale below 1.0x reduces the pixel count your GPU has to shade each frame so gameplay stays responsive, while Settings lets you override it if you prefer sharper visuals.
<!-- /lesson:auto-graphics-scale -->
