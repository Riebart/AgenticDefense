# AgenticDefense: New Player Guide

Open `index.html`, choose a difficulty, and defend the Protected Core for as long as you can. You start with two walls, one Human Engineer, and $50.

## 1. Defender mechanics and controls

<!-- lesson:tutorial-tips-intro -->
### Tutorial tips are over here!
- **In the game:** Tutorial tips appear in the yellow **TUTORIAL TIPS** button beside **SETTINGS** at the top of the screen. When a new tip is available, the button lights up. Open it whenever you are ready; tips do not interrupt play.
- **In real life:** Good operational guidance is available when you need it, rather than interrupting work in progress.
- **Why it works this way:** A queue lets you learn at a moment you choose, while keeping control of the defense.
<!-- /lesson:tutorial-tips-intro -->

<!-- lesson:buy-wall -->
### Buy a wall
- **In the game:** Walls stop incoming shots. You begin with two walls and can buy up to eight. The first extra wall costs $100, and every later wall costs 1.75 times the previous one. New walls are placed behind the existing walls, arrive with holes, and cannot stop shots that have already passed the wall in front of them.
- **In real life:** Defense in depth uses several controls so that one failure does not immediately expose everything behind it. Examples include network segmentation, identity controls, and application allowlists.
- **Why it works this way:** Each additional layer reduces the chance that a single failure reaches important systems, but every layer costs money to deploy and maintain. In the game, that cost appears as the wall price, ongoing upkeep, and the holes that new walls bring.
<!-- /lesson:buy-wall -->

<!-- lesson:buy-human -->
### Buy a Human Engineer
- **In the game:** The first extra Human Engineer costs $50. Each additional Human costs four times the previous one. A Human who finishes patching a hole seals it completely.
- **In real life:** Skilled security staff are limited and expensive. They can investigate, make judgment calls, and take responsibility for changes.
- **Why it works this way:** Reliable human capacity is scarce, so adding another experienced person is a major investment rather than a routine purchase.
<!-- /lesson:buy-human -->

<!-- lesson:buy-ai -->
### Buy an AI Bot
- **In the game:** The first AI Bot costs $25, and each additional Bot costs 1.2 times the previous one. Bots travel and patch faster than Humans, cost about 15% as much to dispatch, and do not burn out. They cannot block shots that have passed the innermost wall.
- **In real life:** Automation can perform routine response work quickly and at lower cost, but it still needs review. An automated change can be incomplete or incorrect.
- **Why it works this way:** Bots are inexpensive enough to deploy in numbers, but speed and low cost do not guarantee a correct or complete repair.
<!-- /lesson:buy-ai -->

<!-- lesson:dispatch-basics -->
### Dispatch, travel, and queues
- **In the game:** Click or tap a hole to send an available idle worker, or pay to queue a job when the workers you want are busy. Use the buttons in the bottom left (`AUTO (H 1ST)`, `NEAREST`, `HUMAN ONLY`, or `AI BOT ONLY`) to choose how patching work is assigned. Workers must return to Base before taking another job. A worker that is traveling or queued has not started patching yet. Move the mouse or drag vertically to aim the Core Shield.
- **In real life:** Incident response teams assign work based on availability, skills, and priority. Responders need time to begin work on an issue, complete it, and return before taking the next one. Patching often involves documentation, process changes, or other work once the technical patch is complete, while incident response requires debriefing and documentation before the responders are freed up for the next task.
- **Why it works this way:** Assigning a job does not immediately contain a problem. Travel and return time make it important to decide which breach needs attention first.
<!-- /lesson:dispatch-basics -->

<!-- lesson:human-ai-supervision -->
### Human-in-the-loop patching
- **In the game:** If an AI Bot finishes while a Human is actively patching the same hole, the Bot has a 50% chance to seal the hole and a 50% chance to reduce it further. It cannot make the hole larger. Look for `SUPERVISED`. A Human who is traveling, queued, or patching another hole does not provide supervision.
- **In real life:** Human-in-the-loop coordination means a person reviews or oversees an automated action before its result is accepted. This can catch mistakes that automation alone might miss.
- **Why it works this way:** The Human must be present when the AI Bot finishes. Human-AI coordination improves reliability, but it requires scarce human attention at the right moment.
<!-- /lesson:human-ai-supervision -->

<!-- lesson:multi-ai-repair -->
### Patching together
- **In the game:** While workers are patching a hole, it becomes harder for shots to pass through, even if an AI Bot later makes it larger. A partial patch reduces the hole, and other workers can continue. A complete seal sends every worker home and clears queued jobs without refunds. The percentage badge shows the most advanced patch on that hole, not the combined progress of every worker. You can assign more than one AI Bot to a hole if you own more than one.
- **In real life:** Teams can reduce exposure with an interim mitigation while working toward a permanent fix. Extra responders can help, but duplicated work still uses capacity.
- **Why it works this way:** More workers can reduce a breach sooner, but they do not guarantee that the first worker to finish will produce a complete fix. Once one worker seals the hole, the others stop.
<!-- /lesson:multi-ai-repair -->

<!-- lesson:ai-dispatch -->
### AI patch outcomes
- **In the game:** An unsupervised AI Bot has a 25% chance to seal a hole, a 50% chance to reduce it, and a 25% chance to cause a regression that makes the hole up to 40% larger. A Bot takes about 1.5 seconds to patch, and larger holes take longer. Use `AI BOT ONLY` or Shift-click to send a Bot deliberately.
- **In real life:** Automated remediation can be fast, but it can also leave an issue partly addressed or make an incorrect change.
- **Why it works this way:** Automation is useful for handling many issues quickly, but review reduces the chance that an automated action makes a problem worse.
<!-- /lesson:ai-dispatch -->

<!-- lesson:ai-regression -->
### AI regression
- **In the game:** A regression occurs when an unsupervised AI Bot makes a hole larger than it was when that Bot began, up to the game’s safe size limit.
- **In real life:** A regression is a change that makes a problem worse or introduces a new problem while attempting to fix another. An automated change can create a new exposure or undo part of an existing fix.
- **Why it works this way:** Active patching may have reduced the hole before the Bot finished. Human-in-the-loop supervision prevents this outcome; owning a Bot by itself does not.
<!-- /lesson:ai-regression -->

<!-- lesson:human-stamina -->
### Human stamina
- **In the game:** Human Engineers recover 18 HP per second while idle at Base. They use stamina only while actively patching: 6 HP per second on Medium, less on Easy, and more on Hard. Larger holes take longer to patch and therefore use more stamina.
- **In real life:** Response work uses a person’s time and energy. Someone who is constantly responding may not be available for the next urgent issue.
- **Why it works this way:** Stamina changes only while patching and while recovering at Base, so you can plan around fatigue instead of guessing when a worker will become unavailable.
<!-- /lesson:human-stamina -->

<!-- lesson:human-burnout -->
### Human burnout
- **In the game:** When a Human reaches zero HP, they stop patching, return to Base, and cannot work or power the Core Shield until fully recovered. A patching burnout does not refund the dispatch fee and can reopen a nearly sealed hole slightly. Blocking a shot with the Core Shield can also cause burnout, but it does not change a hole.
- **In real life:** If an organization exhausts its available responders, it loses both the current response and its ability to handle the next issue.
- **Why it works this way:** Waiting until someone is completely exhausted costs more than recalling them early. Burnout removes both the repair in progress and the emergency capacity that person provided.
<!-- /lesson:human-burnout -->

<!-- lesson:core-shield -->
### Core Shield
- **In the game:** The healthiest eligible idle Human at Base powers the Core Shield. The shield is at least 3 HP tall and can reach up to 24% of the arena height. Blocking a shot uses 90% of that Human’s remaining HP. If you dispatch the only eligible Human, the shield goes offline until another eligible Human returns to Base.
- **In real life:** Teams must balance planned remediation work with keeping someone available for urgent response.
- **Why it works this way:** The shield is not a separate system. It is the capacity of a Human who is not already assigned to another job, and one emergency save can use most of that capacity.
<!-- /lesson:core-shield -->

<!-- lesson:queue-cancel -->
### Cancel a queued ticket
- **In the game:** On a hole that already has a queued job, use the secondary action to cancel the newest unclaimed ticket and receive a full refund. Recall/Cancel mode does nothing on a hole with no queued ticket.
- **In real life:** Work that has not started can often be removed from a queue without disrupting someone already working on another task.
- **Why it works this way:** A full refund applies only to an unclaimed ticket. Removing the newest ticket first matches the request you most recently made.
<!-- /lesson:queue-cancel -->

<!-- lesson:worker-recall -->
### Recall a worker
- **In the game:** If a hole has no queued ticket, the secondary action recalls one worker, Human first, without a refund. To recall a particular worker, select their roster pill or their moving sprite away from a hole. Recalling a Human who is patching preserves the progress made so far without making the hole larger.
- **In real life:** Stopping work that has already begun is different from canceling a request before anyone starts it.
- **Why it works this way:** You can bring a Human back to power the shield or prevent burnout, but the dispatch fee is not returned and the hole remains only as patched as it was.
<!-- /lesson:worker-recall -->

<!-- lesson:queue-escrow -->
### Reserved patch budget
- **In the game:** A flexible queued job reserves the Human patch price. If an AI Bot claims it, you receive most of the difference back. If you own a Bot and can afford only the Bot price, a flexible mode can dispatch or queue a Bot instead.
- **In real life:** A team may reserve budget for specialist work, then use a lower-cost automated workflow when it can complete the job safely.
- **Why it works this way:** The reservation is based on the price when you queue the job, so a later change in the hole does not change the refund. A Human-only or AI-only mode does not silently switch worker types.
<!-- /lesson:queue-escrow -->

<!-- lesson:budget-breakdown -->
### Budget and repair depth
- **In the game:** Easy, Medium, and Hard start at $15, $10, and $7 per second. Each extra wall costs $1.50 per second in upkeep, and each open hole without an active patcher costs $0.45 per second. Net income never falls below $2 per second. A hole of the same size costs 1.5 times more to patch for each wall farther inward. Select the gold Budget chip to see the breakdown. A worker traveling to a hole does not stop its income drain.
- **In real life:** Security spending supports both maintaining controls and responding to incidents that remain open.
- **Why it works this way:** Buying more walls and leaving holes open both reduce the money available for response. The income floor keeps you playing, but it does not make neglect free.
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
- **In the game:** ARTEX sweeps the entire outer wall. Narrowing its fire later does not stop the current sweep from covering the top and bottom.
- **In real life:** Automated attackers often begin with broad scanning to find exposed systems, rather than attacking only one known weakness.
- **Why it works this way:** A precise attack does not make an untested part of the perimeter safe.
<!-- /lesson:artex-scan -->

<!-- lesson:artex-lock -->
### ARTEX lock
- **In the game:** After ARTEX gets a shot through the outer wall, it focuses tighter, faster fire on that hole until the hole is sealed.
- **In real life:** An attacker that finds a weakness often focuses on it repeatedly rather than continuing to scan broadly.
- **Why it works this way:** A hole that has already allowed traffic through is more urgent than its size alone suggests.
<!-- /lesson:artex-lock -->

<!-- lesson:artex-upgrade -->
### Attacker upgrades
- **In the game:** ARTEX upgrades add shots and narrow its firing spread. Higher difficulty causes upgrades to arrive sooner.
- **In real life:** Attacker tooling and techniques improve and evolve continuously, independently of the defender’s choices. Defense must adapt as the threat changes.
- **Why it works this way:** The threat grows over time. Surviving longer means facing a stronger attacker, so defense must keep pace.
<!-- /lesson:artex-upgrade -->

<!-- lesson:artex-multi-lock -->
### Multiple locks
- **In the game:** Later upgrades let ARTEX focus on up to four holes at once. Unused targeting capacity does nothing until more than one hole is actually locked.
- **In real life:** An attacker can pursue several confirmed weaknesses at the same time.
- **Why it works this way:** Once multiple openings exist, the attacker can pressure them in parallel rather than waiting for one to be resolved.
<!-- /lesson:artex-multi-lock -->

<!-- lesson:breach-emergence -->
### New holes and growth
- **In the game:** After the opening setup, new holes appear on a timer and grow when no worker is actively patching them. A hole opened by a CVE wave is a separate event.
- **In real life:** Systems change, configurations drift, and newly discovered flaws can create exposure even after earlier issues have been resolved.
- **Why it works this way:** An unaddressed vulnerability does not remain unchanged. Traveling toward a hole does not count as containing it.
<!-- /lesson:breach-emergence -->

<!-- lesson:artex-overdrive -->
### Overdrive
- **In the game:** When the outer wall has no holes, ARTEX enters `OVERDRIVE`. Outer-wall hole discovery and REA charging become three times faster.
- **In real life:** Reducing known exposure can cause an attacker to spend more effort looking for another way in.
- **Why it works this way:** A clean outer perimeter is valuable, but it does not end the run. Keep enough response capacity available for the next issue.
<!-- /lesson:artex-overdrive -->

<!-- lesson:foothold -->
### Footholds
- **In the game:** After two shots pass through an eligible hole, or three on Easy, a foothold turret can appear there and shoot at the next wall until you seal the hole.
- **In real life:** An attacker may establish sufficient control over a system within a defender’s environment to launch further attacks from there, even if their original access is cut off.
- **Why it works this way:** Sealing the original hole removes the foothold. Blocking its shots does not.
<!-- /lesson:foothold -->

<!-- lesson:projectile-routing -->
### Projectile routing
- **In the game:** Normal shots bounce off the top and bottom rails and choose a new target after crossing a wall. This is arcade routing, not a literal network path.
- **In real life:** Traffic or an attacker that gets past one control may be redirected toward another exposed path rather than simply disappearing.
- **Why it works this way:** A shot that crosses a wall can still threaten a later layer. A missed shot does not mean the danger is gone.
<!-- /lesson:projectile-routing -->

<!-- lesson:rea-porting -->
### REA porting
- **In the game:** REA is the attacker’s secondary ability. Time and blocked shots charge its meter. When REA activates, it can open or enlarge an inner hole aligned with an outer hole. A full meter is a warning, not the attack itself.
- **In real life:** Attackers may combine several limited weaknesses into a path toward an important system. A weakness in one layer can enable access to another.
- **Why it works this way:** Inner defenses matter even when the outer perimeter seems handled. An aligned opening can become a route to a deeper layer.
<!-- /lesson:rea-porting -->

<!-- lesson:cve-wave -->
### CVE wave (Coordianted disclosure)
- **In the game:** A CVE wave gives a three-second warning, then opens a hole on every wall. Use the warning to preserve money, workers, and shield capacity.
- **In real life:** Coordinated disclosure is the process of reporting a vulnerability to the affected vendor so it can develop and release a fix before public details expose users to unnecessary risk.
- **Why it works this way:** A vulnerability in a widely used component can affect many systems at once. Defense in depth does not prevent every systemic event; it determines whether you still have capacity when every layer is affected at the same time.
<!-- /lesson:cve-wave -->

<!-- lesson:core-homing -->
### Core homing and the end of a run
- **In the game:** Shots that get past the innermost wall home in on the Core. One shot reaching the Core ends the run. Best survival time is tracked separately for each difficulty. Higher difficulty reduces income and increases Human stamina use.
- **In real life:** Protecting the critical asset matters more than counting the attacks that other controls stopped.
- **Why it works this way:** The score measures how long you manage escalating pressure, not how many holes you seal. A shot that reaches the Core ends the run immediately.
<!-- /lesson:core-homing -->

<!-- lesson:auto-graphics-scale -->
### Automatic graphics scaling
- **In the game:** The game may automatically lower its graphics resolution to keep gameplay responsive on your device. You can change this in **SETTINGS** at the top of the screen.
- **In real life:** Real-time graphics engines can reduce rendering resolution to maintain a smooth frame rate on limited hardware.
- **Why it works this way:** Lowering the canvas resolution reduces the number of pixels the GPU must draw each frame. **SETTINGS** lets you choose a sharper image or prioritize performance.
<!-- /lesson:auto-graphics-scale -->
