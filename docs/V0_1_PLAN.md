# Gun and Run v0.1 plan

Build spec, copied from the planning doc on 2026-12-22. Only rows whose **Call** column says `v0.1` get built; `Later` and `Cut` rows are recorded so nobody adds them by accident. How the code is laid out: [`ARCHITECTURE.md`](ARCHITECTURE.md). The part on where the game was describes the version before v0.1, which now only exists in git.

## The game: a hero car leading a squad on foot

You drive one armored hero car while a squad of soldiers runs alongside it. **Gates change the squad. Crates give the car powers.** Each system has one job, so a new player can read the game at a glance.

The car you pick is the base of the build: it sets the weapon, the stats and the special rule. The run then adds up to five powers on top.

The mob is workable because it is **one number, not many characters**. A squad of 40 is a single integer with 40 runners drawn around the car. Enemy packs work the same way, so a fight between two mobs is subtraction.

Build it in grey boxes first and play it before any final art is made. If the squad isn’t fun by the end of phase 1, the fallback is the solo car, and most of this plan still applies.

### Settled

- Hero car plus a mob, and the mob is soldiers on foot.
- Two-way gates act on the squad only: add, subtract, multiply, divide.
- Tough crates give the choice of three powers.
- Each car has its own fixed weapon.
- No evolutions. More run powers instead.
- Three modes: a short campaign that unlocks everything, endless, and a one-minute sprint.

### Still open

Each pick stands unless you change it.

| # | Question | My pick | Why |
| --- | --- | --- | --- |
| 1 | How many powers per run? | 5 slots with 3 levels each; 3 slots in the sprint | With only 3 slots, your build is set about a minute in and every later crate is just a level-up |
| 2 | What art style? | Flat vector with chunky outlines, drawn in code as SVG | Agents can produce and revise it consistently; no artist needed |
| 3 | Does the name change? | Keep Gun and Run | It fits even better now that the squad is running |
| 4 | Reset existing saves? | Yes, with a one-time scrap grant | Characters and upgrade tracks change too much to map across |
| 5 | Sounds and music? | Synthesized effects; you choose the music | I can’t judge music by ear |

## Where the game is today

The code is a sound base: characters, weapons, gates, powers and enemies are all defined as data, so new content is mostly new rows. The weak spots are choice, feel and presentation. This comes from reading the source, building it and playing the first 30 seconds at phone size.

### What holds the game back

- **Gates aren’t choices.** One gate appears about every 10 seconds in one random lane, and all eight types are positive. You either reach it or you don’t.
- **The road doesn’t move.** It is a static shape, so nothing sells speed.
- **Each minute has one enemy type.** Enemies arrive one at a time and all do the same thing: descend, then touch you.
- **Bosses are large ordinary enemies.** At base gun damage, bosses 1 to 4 die in about 5 to 14 seconds of steady hits and the final boss in about 21. Boss 2 has less health than boss 1.
- **The weapons are nearly the same.** All three deal 85 to 87 damage per second on paper.
- **Builds don’t lock in.** A run offers roughly 20 upgrade picks across 45 power levels, with no slot limit and no evolutions.
- **There is no sound** and very little feedback on hits, kills or pickups.
- **Your thumb covers the player.** The character sits 24 px from the bottom edge and moves toward your finger.
- **Tall phones waste space.** On a 390 × 844 screen, about 150 px is black bars.
- **The title screen overlaps itself.** The how-to-play text runs under the buttons, and the weapon stats print over the store line.

### Bugs to fix whatever you decide

| Bug | Effect | Where |
| --- | --- | --- |
| Timers run during pause and drafts | Invulnerability, regen, slow and the beam all expire while the game is frozen | `GameScene.ts`, `PowerRuntime.ts` |
| Aura damage loops forward while removing dead enemies | After a kill, the wrong enemies get hit or some are skipped | `PowerRuntime.ts`, `tickAura` |
| Hit flash saves the current color as the original | Two power hits within 90 ms can leave an enemy white for good | `PowerRuntime.ts`, `flashEnemyPowerHit` |
| Progress saves to disk on every kill | Avoidable stutter risk on phones | `GameScene.ts`, `onEnemyKilledReward` |
| Breaking a chest with everything maxed gives nothing | Dead reward late in a run | `GameScene.ts`, `handleChestDestroyed` |
| Two soldier images total 1.8 MB and display at 56 × 48 px | Slow first load | `public/assets/sprites/player` |

## Why these games hook people

Gate runners are great at the first five minutes and weak after that. Roguelites have the opposite shape. Combining them is a sound idea, because each covers the other’s gap.

**How solid this is:** the linked claims come from search summaries. The articles themselves were blocked by this environment’s network settings, so treat the figures as leads. The “what to copy” points are my design judgment.

### What the sources suggest

- **Gate shooters win attention.** Ads built on the idea reportedly make up over half of Last War’s ad impressions, and the minigame fills over 60% of its first 4 to 5 minutes ([Naavik](https://naavik.co/digest/how-last-war-is-winning-the-4x-game/)).
- **Order matters.** In Mob Control, +2 followed by ×3 can turn 10 units into about 60 across a wave ([Mistplay](https://www.mistplay.com/blog/how-to-play-mob-control)). Choosing the order of add and multiply is the small puzzle inside the spectacle.
- **Losing has to be cheap.** Mob Control players win most sessions, and a loss costs a minute or two ([MAF](https://maf.ad/en/blog/mob-control-analysis-hybrid-casual/)).
- **Near misses bring people back.** Peter Howell credits Vampire Survivors’ pull to near misses, layered rewards, and feelings of competence and autonomy ([The Conversation](https://theconversation.com/vampire-survivors-how-developers-used-gambling-psychology-to-create-a-bafta-winning-game-203613)).
- **Frequent rewards beat big ones.** One analysis puts a Vampire Survivors reward at about every 23 seconds ([J. Boger](https://jboger.substack.com/p/the-secret-sauce-of-vampire-survivors)).
- **One thumb, two states.** Archero’s early retention is credited to its move-or-shoot simplicity ([Deconstructor of Fun](https://www.deconstructoroffun.com/blog/2019/8/9/why-archero-banked-25m-but-leaves-25m-hanging-hlx9n)).
- **An upgrade should change how you play,** not only raise a number ([The Escapist](https://www.escapistmagazine.com/roguelites-items-power-scale-game-development-vampire-survivors/)).

### What to copy

1. **A number you can see.** The squad count sits beside your car, and the crowd itself is the health bar.
2. **A choice every 6 to 8 seconds** that takes under a second to read.
3. **Visible regret.** You drive past the ×2 you didn’t pick.
4. **Swings both ways.** Losing 20 soldiers makes winning back 30 feel better.
5. **Shooting changes the gate.** A −10 gate climbs toward +10 as you hit it, so aim, position and greed all meet in one object.
6. **A run summary that shows how close you were:** boss health left, best squad, next unlock.

### What to leave out

No energy timers, forced ads, paid power or fake difficulty. Your design doc already rules these out. The hook should come from reward density inside a run, not from pressure outside it.

## Core loop: drive, pick a gate, grow, survive

*Diagram: The number beside the car is the score, the army and the health bar (Play screen concept, not final art)*

24\
+12 · -6\
40\
thumb drags here\
Enemy pack\
One count, drawn as many. Shots lower it.\
Contact trades one raider for one soldier.\
Gate pair\
Spans the road, so you always pick one.\
Shooting a gate raises its number.\
Hero car and squad\
The squad adds firepower and takes hits first.\
The run ends when the car is destroyed.\
Thumb zone\
The car sits higher, so your thumb never hides it.

### Squad

Simulating every soldier with their own health, steering and gun is where mobs usually break: cost climbs and balance explodes. Here the soldiers are display only. It is like modeling a fluid by its flow rate instead of its molecules.

| ID | Suggestion | Detail | Call |
| --- | --- | --- | --- |
| C1 | Squad is one integer | Start at 5, cap at 60. Every soldier on screen counts as one, so the number never lies | v0.1 |
| C2 | Soldiers follow fixed slots | Each slot sits on a spiral around the car. Runners spring toward their slot like a damped follower, with no soldier-to-soldier physics | v0.1 |
| C3 | Squad fires as a group | A few shared bullet streams carry the whole squad’s damage. 40 soldiers roughly equal the car’s starting gun *(changed after the first playtest: nobody saw them shoot, so every shot now comes from a soldier’s own rifle, over the full width of the crowd, and the squad does more of the damage)* | v0.1 |
| C4 | Mob against mob is subtraction | Contact removes soldiers and raiders one for one, spread over about half a second so you see it grind *(changed after the first playtest: only raiders who reach the squad trade; the rest of a wide pack runs past)* | v0.1 |
| C5 | Soldiers shield the car | Packs hit soldiers first. Rams, bombs and bosses can still reach the car | v0.1 |
| C6 | Overflow becomes Overdrive | Soldiers gained past the cap turn into a short fire-rate burst, so a big gate is never wasted | v0.1 |
| C7 | Width is a tradeoff | A bigger squad is wider, so it clips more hazards. Narrow gaps cost soldiers | v0.1 |
| C8 | Running pace | The road moves at a hard run, not highway speed, so soldiers keep up believably. Dust and scenery supply the energy | v0.1 |
| C9 | Soldier types | Shield carriers, flamethrowers, medics | Later |

### Gates: squad only

| ID | Suggestion | Detail | Call |
| --- | --- | --- | --- |
| G1 | Gates come in pairs that span the road | Every gate moment is a forced choice, about every 7 seconds | v0.1 |
| G2 | Four kinds of math | +N, −N, ×2, ÷2. Multiply gates are rare and usually sit beside a safe add *(changed after the first playtest: ×1.5 too, more often, and beside an add that may be worth more)* | v0.1 |
| G3 | Shoot to charge | Each hit raises an add or subtract gate, up to a cap. Red gates can turn green *(changed after the first playtest: no cap; each point costs more than the last)* | v0.1 |
| G4 | Gate director | Picks pairs from a budget based on run time and squad size, so a run can’t be ruined by luck alone *(built: pack sizes lean the same way)* | v0.1 |
| G5 | Moving gates | Gates slide sideways later in a run *(built: the line between the two gates slides, so a pair always spans the road)* | v0.1 |
| G6 | Guarded gates | A pack sits in front of the best option | v0.1 |
| G7 | Today’s stat gates | Damage, fire rate and crit become powers or car upgrades. Repair comes from beating elites | Cut |
| G8 | Three-way or mystery gates | Test pairs first | Later |

### Supply crates

| ID | Suggestion | Detail | Call |
| --- | --- | --- | --- |
| S1 | Tough crates, choice of three | Breaking one pauses the run and offers three powers | v0.1 |
| S2 | A real cost to open | About 3 to 4 seconds of focused fire for a typical build. Toughness follows run time, not your damage, so a strong build feels strong | v0.1 |
| S3 | Crates compete with everything else | While you shoot the crate, you aren’t shooting the pack or charging the gate *(changed after the first playtest: from stage 3 on it also stands before the lesser gate or among raiders)* | v0.1 |
| S4 | Visible progress | A number and three stages of cracks, then a burst | v0.1 |
| S5 | Missing one hurts | An unbroken crate plows through and costs a few soldiers | v0.1 |
| S6 | About 12 picks in a 5-minute run | Roughly 8 crates plus one pick from each of 4 elites, down from about 20 today | v0.1 |

### Modes

All three modes share the same road, enemies and powers. A mode is a settings file: length, pattern deck, difficulty curve and scoring. That keeps three modes affordable.

| ID | Mode | How it works | Call |
| --- | --- | --- | --- |
| R1 | Campaign | 10 stages across three road looks, growing from about 2 minutes to 5. Every stage ends in an elite or boss and unlocks something | v0.1 |
| R2 | Endless | Opens after stage 5. An elite every minute, rising difficulty, best distance saved | v0.1 |
| R3 | Sprint | One minute, opens after stage 1. Details below | v0.1 |
| R4 | Hand-made patterns | Short combinations of gate, pack, crate and hazard, drawn from a shuffled deck instead of random timers | v0.1 |
| R5 | Stage 1 teaches | Scripted opening: drag, gate, shoot a gate, crate. This replaces the text wall *(built: raiders come last; the words ride on the road beside what they are about, and a finger shows the drag)* | v0.1 |
| R6 | Breathers | About 5 calm seconds after each elite, so spikes read as spikes | v0.1 |
| R7 | Heat levels | Endless covers replay value for now | Later |
| R8 | Route forks | Choose a road mid-run: repairs or an ambush | Later |
| R9 | Daily seed and online leaderboard | Best suited to the sprint, but needs a server | Later |

### The one-minute sprint

This mode should be the purest version of the ad game: all growth, no waiting, and an ending you can see coming.

1. **0:00** Start with 10 soldiers. A gate pair arrives about every 4 seconds.
2. **0:10, 0:25, 0:40** Three quick crates. You get 3 slots, and powers start at level 2 so they matter at once.
3. **0:50** A last ×2 gate, guarded by a large pack. *(Built: one more pair at 0:55, so the last ten seconds aren't empty.)*
4. **1:00** Your squad charges a line of barricades. Each one costs soldiers, and the further you break through, the higher your score. *(Built: shooting can halve a line's cost, and a car with no soldiers left rams on with its health. Every line has a green gap that costs half, so steering decides how far you get.)*

Restart is one tap with no menus in between. Car upgrades are switched off, so a personal best is always about play.

## Theme and hero cars

The setting is a wasteland highway: your car leads the last squad on foot through raider territory. Desert road warriors are a genre anyone can use. The film’s names, characters, vehicle designs and catchphrases are not, so agents get an explicit list of terms to avoid.

Two current powers have the same problem. Kamahaha wave (Dragon Ball) and Time stone (Marvel) get new names below.

| ID | Suggestion | Detail | Call |
| --- | --- | --- | --- |
| T1 | Wasteland highway theme | Souls become **scrap**, chests become **supply crates**, the store becomes the **garage** | v0.1 |
| T2 | Three road looks | Desert day, canyon dusk, storm night. Same road, different palette and props | v0.1 |
| T3 | Short radio chatter | One-line text barks for elites, big gates and near-death *(built: stage starts too, with a switch in the settings)* | v0.1 |
| T4 | New biomes | Salt flats, ruined city, refinery | Later |

### Hero cars

Picking a car is picking a build. Its weapon, stats and special rule all push the same way, and each car wants different powers. Ship five and hold two.

| ID | Car | Weapon | Stats lean | Special rule | Wants powers that | Unlock | Call |
| --- | --- | --- | --- | --- | --- | --- | --- |
| V1 | Rustbucket, muscle car | **Twin guns:** steady and accurate, charges gates well | Balanced | Add gates give +2 extra soldiers *(built: +3)* | Grow the squad | Start | v0.1 |
| V2 | Skitter, dune buggy | **Scattergun:** shreds packs up close, weak at range | Fast, high crit, fragile | Near misses build bonus damage; a hit resets it *(built: beating something close by counts too; soldiers fighting raiders is no hit)* | Reward closeness | Stage 2 | v0.1 |
| V3 | Mule, armored hauler | **Rocket pod:** splash damage, slow to fire | Tough, slow, wide | Squad cap 80; rams small packs for free | Add blasts and armor | Stage 4 | v0.1 |
| V4 | Longhorn, gun truck | **Minigun:** huge damage once spun up | High fire rate, average armor | Spin builds while you hold a lane and drops when you leave it | Defend a position | Stage 6 | v0.1 |
| V5 | Nomad, solo racer | **Rail rifle:** pierces the whole lane, few shots | High damage, no squad | Squad gates add or remove stacks of car damage *(built: shown as cells; raiders knock some out, barricades cost them, spare ones repair the car)* | Boost the gun | Stage 8 | v0.1 |
| V6 | Cinder, tanker truck | **Flamethrower:** burns everything in a short cone | Tough, short range | Leaves a burning trail | Spread fire | To be decided | Later |
| V7 | Hearse | To be decided | Fragile, big squad | Fallen soldiers explode and may return as ghosts | Spend the squad | To be decided | Later |

Today’s guns carry over as starting points: assault rifle to twin guns, shotgun to scattergun, burst SMG to minigun. The Soldier and Ranger characters retire.

## Run powers

The pool grows from 9 powers to 23: the nine existing ones reworked, plus 14 new. You hold five per run, so most of the pool is left out each time and runs stay different.

### Build rules

| ID | Suggestion | Detail | Call |
| --- | --- | --- | --- |
| B1 | Five slots, three levels each | 15 levels against about 12 picks, so you rarely finish everything. Fewer levels means each one is a jump you can feel, down from five today | v0.1 |
| B2 | Three slots in the sprint | Three crates, three powers | v0.1 |
| B3 | Helpful offers | Once you own a power, one of the three cards usually upgrades something you have | v0.1 |
| B4 | Level 3 changes behavior | Level 2 is a bigger number. Level 3 adds a twist, which gives some of the thrill of an evolution without recipes to learn | v0.1 |
| B5 | Small boosts when full | Once all five powers are maxed, cards offer repairs, soldiers or +5% damage. Fixes today’s empty chest | v0.1 |
| B6 | Start with 12 powers | The campaign unlocks the other 11, so early choices stay simple | v0.1 |
| B7 | Rarity and tag bonuses | More rules to learn; add only if drafts feel flat | Later |
| B8 | Evolutions | Too much to learn for a casual game, and each needs its own content | Cut |

### The nine existing powers

| ID | Now | Finding | v0.1 version | Level 3 twist | Call |
| --- | --- | --- | --- | --- | --- |
| P1 | Damage shield | Solid, but it blocks Thorns from ever triggering | **Plating:** absorbs a hit, then recharges *(built: a whole smash, squad included, or part of a barricade)* | A broken plate sprays shrapnel | v0.1 |
| P2 | Damage aura | Fine, but plain | **Saw blades:** spin around the car and cut what gets close | A second, wider ring | v0.1 |
| P3 | Fire wall | Hits the full road width with no aim needed | **Oil fire:** hits leave burning patches | Patches spread to nearby enemies | v0.1 |
| P4 | Martyrdom | Weak early: 8% chance for a 25-damage mine | **Volatile cargo:** kills often drop mines | Mines set each other off | v0.1 |
| P5 | Kamahaha wave | Level 1 is nearly a loss on a single target: the beam deals 116 while you give up about 87 of gun damage and can’t move | **Nitro lance:** a forward burn you can still steer | Ignites the whole lane | v0.1 |
| P6 | Lightning | Very weak at level 1 (about 5 damage per second) | **Tesla coil:** strikes often and chains | Struck enemies are stunned | v0.1 |
| P7 | Time stone | Slows enemies 19% of the time at level 1 and 76% at level 5 | **EMP pulse:** slows everything on screen, up to about half the time | Disarms vehicles too *(built: pulses also do a little damage)* | v0.1 |
| P8 | Soul feast | At level 5 it can heal about 12% of max health per second in the last wave, close to immortality | **Salvage crew:** kills repair the car, with a cap per second | Extra repair becomes a temporary shield | v0.1 |
| P9 | Thorns | Rewards getting hit, with little payoff | **Ram plate:** hitting enemies deals heavy damage | Kills by ramming cost no health | v0.1 |

### New powers

| ID | Power | Effect | Level 3 twist | Boosts | Call |
| --- | --- | --- | --- | --- | --- |
| N1 | Recruiter | Every 15 kills adds a soldier | Elites add 10 *(built: vehicles add 4)* | Squad | v0.1 |
| N2 | War drums | Squad fires faster the larger it is *(built: the car a little too, or it is worth nothing once the squad is small)* | Overdrive lasts twice as long | Squad | v0.1 |
| N3 | Last stand | Fallen soldiers explode | Bigger blast that also slows | Squad | v0.1 |
| N4 | Field medic | Some fallen soldiers get back up | Subtract gates take fewer | Squad | v0.1 |
| N5 | Riot shields | The front row absorbs the first few losses from each pack | Shields also stop bullets | Squad | v0.1 |
| N6 | Molotovs | Soldiers throw fire at the nearest pack | Two throws at once | Squad | v0.1 |
| N7 | Sharpshooters | Every 10 soldiers add a sniper shot at the toughest enemy | Shots pierce | Squad | v0.1 |
| N8 | Gate jammer | Your shots charge gates faster | Can charge multiply gates too | Gates | v0.1 |
| N9 | Extra barrel | Your car’s weapon fires more projectiles | One more on top | Gun | v0.1 |
| N10 | Ricochet | Shots bounce to a second enemy | A third bounce | Gun | v0.1 |
| N11 | Executioner | More damage to elites and bosses *(built: also vehicles, crates and barricades, so it works in the sprint)* | Finishes elites below 10% health | Gun | v0.1 |
| N12 | Side guns | Two turrets that cover the neighboring lanes | They also shoot down bombs | Car | v0.1 |
| N13 | Mortar crew | Lobs shells at the densest pack | Shells split | Car | v0.1 |
| N14 | Drone wingman | Circles the car and shoots | Blocks one hit now and then | Car | v0.1 |
| N15 | Magnet crane | Pulls crates into your lane | None yet | Car | Later |
| N16 | Adrenaline | Damage rises as the car’s health drops | None yet | Gun | Later |

The Nomad has no squad, so N1 to N7 never appear in its offers. That leaves it 16 powers, which is still plenty for five slots.

## Enemies, bosses and progression

Each enemy should ask a different question: dodge, focus, switch lanes or spend soldiers. Waves then mix two or three of them instead of repeating one.

### Enemies

| ID | Enemy | Behavior | What it asks | Call |
| --- | --- | --- | --- | --- |
| M1 | Raider pack | A counted mob of raiders on foot, 5 to 60 strong | Do I have the numbers? | v0.1 |
| M2 | Rammer | Marks a lane, then charges down it | Can you move in time? | v0.1 |
| M3 | Shield truck | Armored front; weak from the side or to splash *(built: it turns to follow you, which shows its side)* | Do you have the right weapon? | v0.1 |
| M4 | Chain pair | Two cars with a chain across two lanes | Kill one, or take the open lane? | v0.1 |
| M5 | Bomber | Lobs marked bombs at the squad | Will you give up your firing line? | v0.1 |
| M6 | Drum truck | Speeds up nearby raiders *(built: all raiders, and it keeps calling small packs)* | Who do you shoot first? | v0.1 |
| M7 | Road hazards | Wrecks, mines and narrow gaps | How wide is your squad? | v0.1 |
| M8 | Harpooner | Drags soldiers out of the squad until killed | Can you break off to save them? | Later |
| M9 | Today’s jumper and sidewinder | Fold their sidestep and weave into raider pack variants | None | v0.1 |

### Elites and bosses

Every attack gets a clear warning and a safe spot. Aim for elites that last 15 to 20 seconds and a final boss that lasts 45 to 60.

| ID | Boss | Pattern | Call |
| --- | --- | --- | --- |
| X1 | The Plow, elite | Pushes wrecks into two lanes, exposes its engine after each push | v0.1 |
| X2 | Twin Fangs, elite | Two cars that swap lanes and fire in turns; the survivor speeds up | v0.1 |
| X3 | The Hive, elite | A carrier that releases raider packs until its doors are destroyed *(built: then its hull lies open and it charges)* | v0.1 |
| X4 | The Overlord, final | A three-section armored road train: turrets, then the bomb rack, then the cab. Gates offer soldiers mid-fight *(drawn driving away from you, so the turret section is nearest; built: it overtakes you to arrive, and lost sections roll back past you while a gate pair comes by)* | v0.1 |
| X5 | More final bosses | One for each new biome | Later |

Campaign stages end in one of these, and stage 10 ends with The Overlord. Endless rotates through all four, tougher each time. Beating an elite repairs the car and gives a power pick.

### Progression

The campaign hands out new cars, powers and modes. Scrap buys modest upgrades on the side. Today the only rewards are small percentages: maxing one loadout costs about 27,800 Souls, against about 2,000 from a full winning run.

| ID | Suggestion | Detail | Call |
| --- | --- | --- | --- |
| Q1 | Campaign unlocks everything | 10 stages give 4 cars, 11 powers and 2 modes. Every stage gives at least one | v0.1 |
| Q2 | The next unlock is always visible | Shown on the stage map and the run summary | v0.1 |
| Q3 | Failing still pays | You keep the scrap you earned, so no run is wasted | v0.1 |
| Q4 | Fewer, bigger upgrades | Four per car (weapon, armor, speed, special rule) and four shared (starting squad, squad cap, rerolls, scrap income), 5 levels each *(built: none but scrap income count in the sprint)* | v0.1 |
| Q5 | Free refunds stay | Good, player-friendly, already built | v0.1 |
| Q6 | Run summary | Time or distance, best squad, damage by source, scrap earned, next unlock, instant retry *(built: a new unlock gets a screen of its own first)* | v0.1 |
| Q7 | Challenges | Feats such as “finish with 50 soldiers”, for bonus scrap | Later |
| Q8 | Paint jobs | Cosmetic rewards for sprint scores and endless distance | Later |
| Q10 | Store before a run | Scrap buys help for one run: a power to start with, one that every crate offers, powers left out, rerolls, soldiers, health. Dear on purpose, no revive, not in the sprint; opens after stage 5 *(added after the first playtest, at the owner's wish)* | v0.1 |
| Q9 | Idle income and daily chores | Works against your no-pressure rule | Cut |

## Visuals, menus, sound and feel

Motion and feedback will improve the look more than detailed art. A scrolling road, dust, shadows, recoil and explosions make simple car shapes look finished.

### In-game visuals

| ID | Suggestion | Detail | Call |
| --- | --- | --- | --- |
| A1 | Nearly top-down camera | Today the road doubles in width from top to bottom. Flatten that to a slight taper so top-down cars look right and lanes stay wide | v0.1 |
| A2 | Scrolling world | Road texture, lane dashes, skid marks, wrecks, cacti and signs moving at different speeds | v0.1 |
| A3 | Vehicles built from parts | Chassis, armor, wheels, weapon and shadow as separate layers. Upgrades show on the car. Soldiers and raiders share one run cycle in different colors and gear | v0.1 |
| A4 | Cars that react | Lean into turns, bounce, recoil, smoke below half health, fire below a quarter | v0.1 |
| A5 | Color rules | You are teal and white, enemies rust and red, gains green, warnings yellow. Nothing else may use those colors *(built: crates and powers are purple)* | v0.1 |
| A6 | Effects set | Muzzle flash, tracers, sparks, explosions, dust, fire, debris, tire tracks | v0.1 |
| A7 | Lighting per road look | Heat haze by day, long shadows at dusk, headlights and lightning at night | v0.1 |
| A8 | Rendered 3D-to-2D sprites | A richer look, but a slower pipeline to revise | Later |

### Menus

| ID | Suggestion | Detail | Call |
| --- | --- | --- | --- |
| U1 | Garage as the home screen | Your car idles center stage with its squad; swipe to change it. One large Drive button and a mode switch | v0.1 |
| U2 | Stat bars, not stat text | Tap a stat for the exact number | v0.1 |
| U3 | Clean driving display | Health and squad count by the car, a run bar with elite markers on top, power icons with cooldown rings. Detailed stats move to pause | v0.1 |
| U4 | Draft cards | Icon, one-line effect, and the level 3 twist shown in advance. The crate bursts open first | v0.1 |
| U5 | Shared interface kit | One set of buttons, panels, icons and a display font instead of hand-placed rectangles | v0.1 |
| U6 | Settings | Volume, shake, flashes, damage numbers, left-handed layout *(built: also vibration and radio chatter; the music slider waits for a track)* | v0.1 |
| U7 | Codex | Powers and enemies you’ve found | Later |

### Feel and sound

| ID | Suggestion | Detail | Call |
| --- | --- | --- | --- |
| F1 | Relative drag | The car moves by how far your thumb moves, not to where it is | v0.1 |
| F2 | Hit feedback | Flash, small knockback, brief freeze on big kills, capped screen shake | v0.1 |
| F3 | Gate payoff | The count rolls up, soldiers run in from the roadside, pitch rises with the number | v0.1 |
| F4 | Merged damage numbers | Combine hits per target so 60 soldiers don’t fill the screen with text | v0.1 |
| F5 | Synthesized effects | About 25 sounds generated in code with ZzFX (MIT license), so there are no audio files to download *(built: 55, with a small synth of our own for better control)* | v0.1 |
| F6 | Music in layers | Drums join at elites, everything at the final boss. Needs a track you choose *(v0.1 ships without; the slot for it is `TRACK` in `src/sound/music.ts`)* | v0.1 |
| F7 | Vibration | Android browsers only; iPhone needs the later app version | v0.1 |

## Tech work and build phases

*Diagram: You play the grey-box version before any final art is built (Build phases, with your go or no-go after phase 1)*

0\. Foundation · Bug fixes, engine upgrade, · split the big scene, tests\
1\. Grey-box core · Squad, gates, crates, packs, · as a one-minute sprint\
You play · Is it fun?\
if not, go solo\
car, then on\
2\. Content, five tracks side by side\
Art\
Cars, road,\
effects\
Combat\
Five cars,\
23 powers\
Enemies\
Types, bosses,\
stages, modes\
Garage\
Menus, unlocks,\
saves\
Sound\
Effects, music,\
vibration\
3\. Combine and balance · Simulated runs, tuning, · phone speed\
4\. Polish · First run, feel, settings, · code review\
v0.1 playtest build · Live on your web page, · ready to send to friends

Phases 0 and 1 run in order, because everything else builds on them. Phase 2 can be split between subagents, since each track gets its own files and a fixed interface to the rest.

### Tech work

| ID | Suggestion | Why | Call |
| --- | --- | --- | --- |
| K1 | Split `GameScene.ts` | At 1,176 lines it holds the display, input, combat, menus and progression. Parallel agents would collide in it constantly | v0.1 |
| K2 | One game clock | A single clock that stops when the game does. Fixes the pause bugs for good | v0.1 |
| K3 | Upgrade Phaser 3.90 to 4.3 | Version 4 replaces the effects system, so upgrading after the visual work means redoing it. A trial copy compiled with no code changes and played correctly for 9 seconds. Cost: about 100 KB more download | v0.1 |
| K4 | Reuse objects | Bullets, soldiers, sparks and numbers come from fixed pools instead of being created and destroyed constantly | v0.1 |
| K5 | One sprite sheet, built by script | SVG sources become one packed image, so the graphics chip draws hundreds of sprites in a few batches | v0.1 |
| K6 | Rules separate from drawing | Squad, gate and damage math run without graphics, so tests can play thousands of runs and report win rates | v0.1 |
| K7 | Automatic checks | Tests and a build on every push. Today only the main branch builds, during deployment | v0.1 |
| K8 | Debug shortcuts | Links that start at any minute, with any loadout and a fixed random seed | v0.1 |
| K9 | Fill tall screens | Show more road instead of black bars; respect notches | v0.1 |
| K10 | Pause when the app loses focus | A phone call shouldn’t end a run | v0.1 |
| K11 | Installable web app | Home-screen icon, full screen, works offline *(built with a small service worker of our own; a new version takes over at the second launch)* | v0.1 |
| K12 | App store and Steam builds | After the playtest proves the loop | Later |

### When each phase is done

| Phase | Done when |
| --- | --- |
| 0. Foundation | The game plays as it does today, the listed bugs are fixed, and tests run on every push |
| 1. Grey-box core | The one-minute sprint works in plain shapes with the squad, gate pairs, packs, crates and a few powers. You play it and make the call |
| 2. Content | Each track meets its rows marked v0.1 and plays correctly on its own through debug links |
| 3. Combine and balance | All three modes run start to finish, simulated runs land near the targets below, and 400 moving sprites hold 60 frames per second on your phone |
| 4. Polish | A new player clears stage 1 without written instructions |

The sprint comes first because it is the cheapest honest test: one minute contains the whole squad idea.

### Starting balance targets

These are my opening guesses, to be corrected by playtests.

- Most new players clear stage 1 on the first try and stage 2 within two.
- Later campaign stages take about 2 to 4 tries each.
- A first endless run lasts 3 to 5 minutes.
- The squad peaks between 30 and 60 soldiers in a typical run and drops by half at least once.
- No single power accounts for more than about 35% of total damage.
- All five cars land within about 15% of each other in simulated win rate.

### Biggest risks

| Risk | Response |
| --- | --- |
| The squad drowns out the car build | Tune each to roughly half of total damage; the phase 1 test checks this |
| Too much on a small screen | Color rules, merged numbers, and a cap on effects |
| Code-drawn art looks amateur | Finish one car, one soldier, one enemy and one stretch of road first, and get your approval before drawing the rest |
| The scope is large: 5 cars, 23 powers, 3 modes | Cut from the bottom: the third road look, moving gates, the last 5 powers, then the fifth car |

