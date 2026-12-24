# STATS.md: the numbers

What players feel, as it is in the code. The code wins: [`src/sim/content/`](src/sim/content/) and [`src/sim/modes/`](src/sim/modes/). Update this file in the same change, and check with `npm run balance`. Curves are straight lines between the points given; squad, raider, crate and gate numbers are the sprint's unless they say otherwise.

**Targets:** a new player beats stage 1 at the first try four times in five and stage 2 within two; stages 3 to 5 take 1.3 to 2.5 tries, 6 to 10 about 2 to 4, and none about 1.5 tries more than the one before; a first endless run lasts 3 to 5 minutes; squads peak at 30 to 60 and halve at least once; no power does more than about 35% of the damage; the cars win about equally often. Since the first playtest also: soldiers do 40 to 50% of the damage in stages 1 to 3 and above 30% later; someone who only dodges gets past about a third to a half of the packs; most gates are still rising when they arrive; from stage 3 on the side that promised more at first is taken in 60 to 75% of pairs, and 60 to 75% of the crates are broken. How it measures up is under [Measured](#measured).

## Squad

| What | Value |
|------|-------|
| Soldiers | Start 10, cap 60 (Mule 80) |
| Squad fire | 9 × soldiers^0.65 damage/s: 26 for 5, 40 for 10, 73 for 25, 129 for 60 (32 ≈ the Rustbucket). Each soldier in turn fires from where they stand: 5 + 0.9 a soldier shots/s, at most 78, past which each hits harder. Outer ones aim a fifth of the way inwards, so some pass a narrow target |
| Overdrive | Fire rate ×1.6 for 0.13 s per soldier over the cap, up to 6 s |
| Road speed | 235 units/s; 420 in the charge. Sight 1040, gun range 940 |

## Cars

| Car | Health | Steering | Gun | Damage/s | Special rule |
|-----|--------|----------|-----|----------|--------------|
| Rustbucket | 100 | 1500 | 2 × 5.4, 8/s | 86 | +3 on add gates |
| Skitter | 95 | 2100 | 7 pellets × 6.4 in a cone of ±0.24 rad, 2.6/s, range 740, 45% damage at full range, 20% crits ×2 | 116 (140 with crits) if all hit up close | Close calls: something passes within 95 of the squad, or dies within 330: +12% damage each, up to 5. A blow, or raiders that reach the car, take them all; soldiers fighting raiders don't |
| Mule | 135 | 640, wide | 2 rockets × 26, blast radius 95, 1.35/s | 70, up to ×2 on big packs | Cap +20; runs over packs of 7 or fewer |
| Longhorn | 110 | 1200 | 5.7, 20/s spun up | 34 → 114 | 30% fire rate until spun up: 2.2 s in place, lost in 0.42 s of leaving. Within 62 of a spot that follows the car at 70/s counts as in place |
| Nomad | 160 | 1800 | 39, 1.5/s, pierces everything | 59 → 153 at 60 cells | Gates give cells: +2.7% gun damage each. Raiders knock out 0.7 cells each and do 20% of the usual damage. Each cell over the cap repairs 0.7 |

## Enemies and crates

| What | Value |
|------|-------|
| Raider | 22 health (campaign and endless: 22 → 58 over 4:00); runs 45/s faster than the road and chases sideways at 225/s within 800. The last 390 are a sprint (not for leapers and weavers): 130/s faster than the road, 325/s sideways |
| Formation | 1.5 times as wide as deep: 20 raiders are about 200 of the road's 660 wide, 40 about 275, 60 about 330 |
| Who fights | Raiders within 36 of the squad's edge at the first touch; the others, if 3 or more on a side, run past as packs of their own |
| Clash | One for one over 0.5 s (at least 14 trades/s); an unblocked raider costs the car 3 health |
| Pack size | 10 at 0:00, 20 at 0:16, 30 at 0:24, 36 at 0:35, 30 at 0:39, 34 at 0:48, 60 at 0:51, 40 at 0:55; × pattern size (0.45–1.4) × ±10% × lean 0.5–1.45 (square root of squad / intended squad) |
| Blasts | Hit a pack for up to twice their damage, once they catch 26 of its raiders |
| Rammer | 230 → 420 health, 1.5 s warning, crushes 8 soldiers, 25 car damage if the car is in the lane; destroying it repairs 20 |
| Crate | 300 / 400 / 500 health; unbroken it costs 5 soldiers, or 15 car health with none left. From stage 3 on, and for the last two of the sprint: right before the lesser or the red gate (0.4 s, no way back), behind a pack (60% health) or with one right behind it (75%) |

## Gates

| What | Value |
|------|-------|
| Add | 3 → 8 over 50 s, × budget 0.6–1.6 ((intended / actual squad)^0.75) × ±15%; the lesser add is 70 to 98% of it (stage 1: 30 to 40%, stage 2: 50 to 85%), and always at least 1 less |
| Subtract | 4 → 12, ±20% |
| Charging | No cap. 40 → 80 damage for the first point, 35% of that more for each one after it; a red gate climbs evenly up to 0 and gets dearer from there. For a squad ahead of plan, points of green gates cost (actual / intended)^0.4 as much |
| ×2, ×1.5 | ×2 where it brings at most 18 soldiers, else ×1.5, else two adds; at most three before the last. The add beside it is 70 to 190% of what the multiplier would bring. Halves round up |
| ÷2 | Rounds up. The subtract beside it is 40 to 140% of what it takes |
| Intended squad | 10 at 0:00, 18 at 0:12, 32 at 0:30, 40 at 0:50 |

## Powers (levels 1 / 2 / 3; the sprint starts them at 2 with 3 slots, longer modes at 1 with 5)

| Power | Numbers |
|-------|---------|
| Plating | 1 / 2 / 3 plates, one back every 18 / 15.5 / 13 s. A plate takes one smash (rammer, crate, bomb, raiders at the car) or 6 / 8 / 10 off a barricade; level 3: 130 damage within 230 when it breaks |
| Saw Blades | 150 / 260 / 270 damage/s within 26 / 30 / 30 of the squad; level 3: another 190 within 84 |
| Oil Fire | A car hit leaves a patch every 0.9 / 0.75 / 0.65 s: 38 / 62 / 76 damage/s for 2.2 / 2.6 / 2.8 s; level 3 spreads within 150 |
| Volatile Cargo | 14 / 18 / 22% of kills drop a mine: 60 / 90 / 105 damage within 95 / 105 / 110; level 3: mines within 230 follow, each 30% stronger |
| Nitro Lance | 180 / 225 / 290 damage/s for 1.5 / 1.8 / 2 s every 6 / 5.6 / 5.2 s, 430 / 500 / 940 long; level 3 also ignites |
| Tesla Coil | 2 × 21 every 1.5 s / 3 × 22 every 1.25 s / 4 × 26 every 1.15 s with a 0.5 s stun |
| EMP Pulse | Every 8 / 7 / 6.2 s: 35 / 50 / 65 damage and 45 / 50 / 55% slower for 2.6 / 3 / 3.1 s; level 3 disarms vehicles |
| Salvage Crew | 0.6 / 0.9 / 1.1 health per kill (a vehicle counts as 12), at most 3 / 5 / 6 a second; level 3: up to 50 extra as a shield that fades by 1.5 a second |
| Ram Plate | 170 / 250 / 360 damage to whatever runs into you, once per 1.5 s and target; level 3: 1 off every barricade, and what that kills costs nothing |
| Recruiter | +1 soldier per 15 / 9 / 6 kills; level 3: +4 per vehicle, +10 per elite |
| War Drums | Squad fire rate +25 / 35 / 50%, and +0.6 / 0.8 / 1% per soldier; car +12 / 20 / 28%; level 3: Overdrive lasts twice as long |
| Last Stand | Each fallen soldier deals 11 / 15 / 19 within 130 / 150 / 210; level 3 halves raiders' speed for 1.2 s |
| Field Medic | 20 / 32 / 45% of soldiers lost on the road return after 0.9 s; level 3: red gates take half |
| Riot Shields | Take the first 3 / 5 / 7 losses from each pack; level 3 stops bullets |
| Molotovs | Every 3 / 2.6 / 2.6 s: 30 / 45 / 45 on impact, then 50 / 72 / 76 damage/s; level 3 throws two |
| Sharpshooters | One shot per 10 soldiers or part of 10 every 1.9 / 1.7 / 1.5 s at the toughest enemy: 28 / 34 / 40; level 3 pierces |
| Gate Jammer | Shots at gates count ×2.5 / 4 / 6; level 3 can turn ×1.5 into ×2 and ×2 into ×3 |
| Extra Barrel | +30 / 45 / 60% of the car gun's damage, as extra shots |
| Ricochet | Car shots bounce for 35 / 55 / 55% within 330 / 380 / 420; level 3 bounces twice |
| Executioner | +50 / 80 / 110% on vehicles, crates, barricades, elites and bosses; level 3 finishes elites below 10% |
| Side Guns | Two turrets, each 3 / 3.6 / 4.5 shots/s × 9 / 10 / 13; level 3 hits missiles |
| Mortar Crew | 62 every 2.6 s / 84 every 2.2 s / 84 plus 3 × 30 every 2.2 s |
| Drone Wingman | 4 / 5 / 6 shots/s × 7 / 8 / 9; level 3 blocks a smash every 9 s |

With nothing left to raise, cards offer +8 soldiers (or cells), a full repair, or +5% to all damage.

Starters and unlocks: `STARTER_POWERS` (12) and `UNLOCKED_POWERS` (11) in [`powers.ts`](src/sim/content/powers.ts).

## Raider vehicles, hazards and variants

Numbers in [`enemies.ts`](src/sim/content/enemies.ts). Health is a multiple of the mode's `vehicleHealth` at that time (campaign: 200 at 0:00, 330 at 1:00, 660 at 4:00, × the stage's toughness).

| What | Health | Does |
|------|--------|------|
| Shield truck | Plate 1.9, body 1.15 | Holds 520 ahead for 5.6 s, following the car at 150/s; the plate stops shots from ahead unless it is turning. Then 1.25 s warning and a charge: up to 8 soldiers, 22 car |
| Chain pair | 0.95 each | Chain over two lanes: up to 12 soldiers, 24 car. Either car's death drops it |
| Bomber | 1.15 | 5 bombs, one every 2.5 s, 1.35 s in the air, radius 98: up to 7 soldiers, 16 car. A bomb has 24 health |
| Drum truck | 1.35 | 11 s: raiders run 80/s faster and chase 1.3× as well; calls a pack of 32% size every 3.4 s |
| Wreck / mine / wall | 0.8 / 0.12 / – | Up to 8 soldiers, 18 car / 5 soldiers, 12 car / everyone outside the gap, 20 car |
| Leapers | As raiders | Jump 175 aside every 1.5 s; bullets miss them for 0.42 s |
| Weavers | As raiders | Sway 165 to either side in 2.6 s |
| Sliding gates | – | The line moves 165 to either side in 4.2 s |

Destroying a vehicle repairs 10 (rammer 20). At most 3 vehicles hold in front of you at once.

## Bosses

Fights speed up (3% a second, up to 2×) and take 7% more damage a second after 28 s (The Overlord: 62 s); raiders called by then are softer to match, so a wall of them can't hold for ever. Beating one repairs half the car and offers a power; the next gate arrives about 7 s later.

| Boss | Attacks | Weak point |
|------|---------|------------|
| The Plow | Wrecks down two of three lanes, 1.3 s warning, up to 8 soldiers and 18 car each; twice below half health | Engine open for 3.5 s after each push; otherwise 30% damage |
| Twin Fangs | 10 bullets down your lane, 1.05 s warning; both cars every third turn. The survivor is 30% faster and charges: 9 soldiers, 22 car | None; two separate cars |
| The Hive | A pack of 34% size from each door in turn. Without doors it slams half the road, 1.3 s warning: 12 soldiers, 24 car | Doors 19% of its health each, 55% damage while closed; hull 20% until all are gone |
| The Overlord | Turrets (30% of its health): bullets along marked lines. Bomb rack (32%): salvos on two of three lanes, then mines. Cab (38%): slams like The Hive, 12 soldiers, 26 car | Rack and engine 35% damage while closed |

## Campaign

Stage table in [`campaign.ts`](src/sim/modes/campaign.ts); time is road time, boss fights come on top. `crowds` multiplies packs, `toughness` health, `harm` what blows cost.

| Stage | Look | New | Elites (health) | crowds / toughness / harm | Unlocks |
|---|---|---|---|---|---|
| 1 Last Exit | day | – | Plow 1:20 (2,000) | 1.1 / 1.15 / 1 | sprint, last_stand |
| 2 Rust Flats | day | rammer | Fangs 1:40 (2,300) | 1.15 / 1.4 / 1.1 | skitter, riot_shields |
| 3 Boneyard Mile | day | hazards | Hive 2:00 (2,100) | 1.65 / 1.45 / 1.35 | drone_wingman, molotovs |
| 4 Red Canyon | dusk | shieldTruck | Plow 2:15 (2,400) | 1.6 / 1.7 / 1.5 | mule |
| 5 Falling Sky | dusk | bomber | Fangs 2:30 (2,300) | 1.48 / 1.7 / 1.45 | endless, ram_plate, the store |
| 6 Ambush Ridge | dusk | leaper | Plow 1:15 (1,500), Hive 2:45 (2,300) | 1.45 / 2.1 / 2.0 | longhorn, oil_fire |
| 7 Chainlink Pass | night | chainPair | Fangs 1:25 (1,900), Plow 3:00 (2,500) | 1.48 / 2.0 / 1.8 | executioner, nitro_lance |
| 8 Drumfire Valley | night | drumTruck | Hive 1:30 (1,500), Fangs 3:15 (3,200) | 1.4 / 2.05 / 1.85 | nomad |
| 9 Storm Front | night | slidingGates, weaver | Plow 1:35 (1,850), Hive 3:30 (3,400) | 1.35 / 2.35 / 1.9 | sharpshooters, volatile_cargo |
| 10 Kingbreaker | night | – | Fangs 1:25 (2,200), Hive 3:00 (3,000), Overlord 3:55 (12,800) | 1.12 / 2.12 / 1.88 | emp_pulse |

These knobs are steep: a tenth more on all three turns a stage that is won four times in five into one that is won every other time. Stage 2 opens with a ×2 beside an add, and says what it does.

Start 5 soldiers, cap 60, 5 slots; adds 4 → 9 over 4:00, points 36 → 130 damage (dearer with toughness), multipliers bring at most 15 soldiers and come up to nine times. A gate pair about every 6 s, a crate about every 22 s. The road brings one more plain pair if it would lie empty for over 4 s before an elite.

## Upgrades

[`upgrades.ts`](src/sim/content/upgrades.ts). Five levels each; a refund pays back the full price. The sprint ignores all of them but Scrap finder.

| Track | For | Each level | Prices |
|---|---|---|---|
| Weapon | one car | +10% damage from the car's gun and its squad | 50, 100, 160, 240, 350 |
| Armor | one car | +10% health | the same |
| Steering | one car | +6% steering speed | × 0.6 |
| Special rule | one car | Rustbucket: +1 on add gates. Skitter: +2 points of damage per close call. Mule: runs over packs 2 larger. Longhorn: 0.2 s less to spin up. Nomad: +0.15 points of damage per cell | × 0.8 |
| Starting squad | all cars | +1 soldier or cell | × 1 |
| Squad limit | all cars | +2 | × 0.8 |
| Rerolls | all cars | +1 a run | × 1.2 |
| Scrap finder | all cars | +8% scrap | × 1 |

Everything together costs 18,900: 3,060 a car and 3,600 for what they share. Someone who only plays on has earned about 95 scrap by stage 2, 710 by stage 6, 2,230 by stage 10 and 2,800 at the end (`TYPICAL_SCRAP` in [`typical.ts`](src/sim/modes/typical.ts), used by the bots and by `save=` links; measured with `npm run balance -- 4 career`). Spent as usual that is about 4.5% weapon and armor a stage. Losing pays too, so whoever is stuck gets stronger: a weaker player (skill 0.7) who wins stage 7 three times in ten wins it four in ten after about five more runs' scrap. Even with everything bought that player still loses stages 7 and 8 four times in ten, so nothing plays the game for you. An old save is swapped for 150 scrap.

## Store

[`supplies.ts`](src/sim/content/supplies.ts). Open once stage 5 is beaten, where tries start to go up; for campaign and endless, not the sprint. Everything lasts one run, is sold once a run and paid as the run starts. No revive, and nothing that pays scrap.

| What | Effect | Price |
|---|---|---|
| Starting power | One unlocked power at level 1, in a slot | 250 |
| Supply order | One unlocked power is among the cards of every draft, rerolls included, until it is at level 3 or can't be taken | 200 |
| Head start | +6 soldiers or cells, within the limit. Gates and packs don't lean against them; when they did, even 24 more were worth nothing | 150 |
| Spare plates | +15% car health | 150 |
| Extra rerolls | +2 | 100 |
| Leave out | Up to 3 powers are never offered; at least 8 stay | 80 |

All of it is 930, about three and a half good runs or five to six of someone who is stuck. Measured with `npm run balance -- 10 store`: the same seeds with and without, stages 6 to 10 (300 pairs) and endless (240), by bots who are after six powers of their own fancy. *Upgrades* is the same 930 spent in the garage instead, which stays:

| Points of stages won | Nothing | Power | Order | Soldiers | Plates | Rerolls | Leave out | Everything | Upgrades |
|---|---|---|---|---|---|---|---|---|---|
| Weak (skill 0.5) | 21% | +9 ±6 | −2 ±5 | +12 ±6 | +8 ±3 | −1 ±3 | −2 ±5 | +30 ±7 | +12 ±5 |
| Learner (0.8) | 41% | +9 ±7 | +2 ±6 | +6 ±6 | +12 ±4 | +1 ±4 | +2 ±7 | +34 ±7 | +15 ±6 |
| Learner after the strongest powers | 60% | +24 ±6 | +17 ±7 | +13 ±6 | +13 ±4 | +1 ±4 | +1 ±7 | +36 ±6 | +18 ±6 |
| Average (1) | 61% | +16 ±6 | −1 ±6 | +10 ±6 | +10 ±3 | +1 ±4 | +1 ±7 | +25 ±6 | +13 ±6 |
| Expert (2) | 92% | +2 | 0 | +1 | +2 | 0 | +2 | +6 ±3 | 0 |

- **An order is worth what the ordered power is worth:** nothing for a random one, +17 points for the best. Rerolls and leaving powers out help a build come together, but not win rates a bot could show.
- **Nothing pays for itself.** Longer and more often won runs bring back at most 21 scrap of every 100 in the campaign and 45 in endless (a learner after the strongest powers, leaving three out; up to 76 at the edge of the error), 8 and 22 for everything together.

## Endless

Start 8, packs × 1.2, blows × 1.15. An elite every 60 s of road: Plow 2000, Fangs 1500, Hive 1300, Overlord 3000 health, × 1.42 per elite met, tempo +5% each up to 1.7. From 0:20 all health rises 40% a minute and blows cost 25% more a minute, compounding. The score is metres (20 road units each).

## Scrap

0.1 a raider, 3 a vehicle, 4 a crate, 15 a boss, 6 a minute, 3 a barricade line; winning stage n adds 40 + 12 × (n − 1). Losing or leaving keeps everything but the win. Endless pays 1.6 times all of it, as it has no win to pay for: about 55 a minute for the average player, like the campaign (55 to 62) and the sprint (67).

## Charge and score

15 lines, 250 units apart, costing 4, 7, 10 … 46 soldiers. 30 damage takes one off a line, down to half its cost. Each line has a cracked gap, 144 wide: with the middle of the car in it the line costs half of what is left. The next gap is 70 to 175 to either side, 0.6 s away. Luck hits a quarter of them, the average bot nine in ten, which is worth about 2.5 lines. Without soldiers the car pays 12 health per point.

Score = 10 per second (up to 1:00) + 5 per raider + 100 per vehicle + 100 per crate + 300 per line, counting the paid share of the line that held.

## Measured

With `npm run balance`, December 2026, after the first playtest; ± is a 95% interval. Tries per stage of a player who starts as a newcomer and learns, and of one who is average from the start (96 careers each, about 50 minutes of play):

| Stage | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Learner | 1.0 | 1.0 | 1.1 | 1.6 | 1.7 | 1.5 | 1.9 | 2.4 | 1.8 | 2.6 ±0.4 |
| Average | 1.0 | 1.0 | 1.0 | 1.1 | 1.2 | 1.2 | 1.5 | 2.1 | 1.9 | 2.4 ±0.4 |

What the average player makes of the road (96 runs each, ±2 points for gates). The Longhorn stands in for the Nomad, who has no squad:

| Road | Better side at first taken | Greens still rising | Raised by | Reds turned green | Crates broken | Broken a run | Packs shot / fought / avoided | Damage car / squad / powers |
|---|---|---|---|---|---|---|---|---|
| 1 | 83% | 94% | 4.3 | 93% | 100% | 3.0 | 1 / 87 / 12 | 40 / 48 / 12 |
| 2 | 77% | 90% | 4.0 | 67% | 100% | 4.0 | 4 / 82 / 14 | 40 / 48 / 12 |
| 3 | 75% | 94% | 4.1 | 63% | 80% | 4.0 | 0 / 77 / 23 | 49 / 39 / 12 |
| 4 | 73% | 91% | 3.9 | 47% | 81% | 3.9 | 0 / 81 / 19 | 50 / 40 / 10 |
| 5 | 76% | 73% | 3.0 | 23% | 63% | 3.8 | 21 / 67 / 12 | 45 / 43 / 11 |
| 6 | 81% | 68% | 2.4 | 14% | 60% | 4.0 | 16 / 65 / 19 | 45 / 38 / 17 |
| 7 | 72% | 75% | 3.1 | 20% | 64% | 4.6 | 2 / 78 / 21 | 49 / 34 / 16 |
| 8 | 77% | 70% | 2.5 | 18% | 61% | 4.5 | 5 / 78 / 17 | 51 / 30 / 19 |
| 9 | 76% | 68% | 2.7 | 18% | 62% | 4.8 | 0 / 74 / 25 | 48 / 34 / 18 |
| 10 | 76% | 74% | 2.7 | 32% | 69% | 6.9 | 4 / 73 / 23 | 42 / 30 / 28 |
| Sprint | 79% | 92% | 3.4 | 32% | 74% | 2.1 | 18 / 71 / 10 | 40 / 45 / 15 |
| Endless | 79% | 79% | 3.4 | 27% | 53% | 5.0 | 16 / 71 / 12 | 37 / 38 / 26 |

- **Only dodging:** the `dodger` bot lures every pack to one side and crosses over late. It avoids 33% / 23% of the plain packs in stages 1 and 2, 32 to 62% later (±3 to 6) and 46% in the sprint. Timing is everything: crossing with the raiders at 400 to 450 mostly works, before 600 or after 300 mostly doesn't, and simply staying on the far side never does. It still gets the better gate in 81 to 93% of pairs.
- **Thinking at gates:** weighing both sides wins 4 to 7 points more of stages 4 to 10 than always taking the bigger number (±3 to 6 each, about 5 ±2 together), and 140 ±44 points in the sprint.

Runs won by the average player with the upgrades of the time, 144 seeds, ±8 points:

| Stage | Rustbucket | Skitter | Mule | Longhorn | Nomad |
|---|---|---|---|---|---|
| 3 | 94% | 99% | | | |
| 4 | 94% | 94% | | | |
| 5 | 92% | 80% | 92% | | |
| 6 | 53% | 61% | 86% | | |
| 7 | 69% | 69% | 79% | 67% | |
| 8 | 56% | 61% | 68% | 50% | |
| 9 | 32% | 45% | 72% | 33% | 58% |
| 10 | 21% | 26% | 26% | 28% | 43% |
| Sprint, mean score | 5,200 | 5,540 | 5,480 | 5,160 | 5,450 |
| Endless, median | 4.8 min | 4.8 min | 5.4 min | 5.0 min | 5.1 min |

- **Fights:** elites 13 to 22 s in the median; The Overlord 45 to 55 s.
- **A new car without upgrades** is far weaker than one that got the old car's scrap back: at skill 1.3 the bare Nomad wins stage 9 in 7% of runs instead of 66%, the bare Longhorn stage 8 in 29% instead of 58% (100 runs each). The bots always take the refund; a player who misses it hits a wall. This was so before the first playtest too.
- **First endless run:** 3.7 / 5.4 / 5.9 minutes (10th percentile / median / 90th), elites included. Most end just before or at The Overlord, five minutes in. An expert with everything lasts 6 to 13.
- **Squads** peak at 51 to 64 on average and halve in nearly every run from stage 3 on, in 13% and 44% of the runs of stages 1 and 2.
- **Powers:** started with in place of another one, none moves the campaign's win rate by more than −10 to +18 points (±11). As drafted none does more than 25% of the damage on average, or 34% in one run of ten.
- **Pacing:** the longest stretch with nothing to decide is 5 s on the road (6 after an elite), a third of the time is quiet at all (half in stage 1), and five things at once are rarer than one second in a hundred.

### What the bots assume

[`people.ts`](tools/balance/people.ts) holds guesses, not measurements:

| | Newcomer | Average | Expert |
|---|---|---|---|
| Sees something and moves after | 430 ms | 280 ms | 200 ms |
| Thumb, across the road | 650/s | 850/s | 1000/s |
| Misses its aim by (standard deviation) | 32 | 16 | 8 |
| Doesn't notice a danger | 40% | 14% | 3% |
| Takes the nearer gate without looking | 25% | 8% | 1% |
| Mind elsewhere, at each look | 55% | 30% | 10% |
| Thinks of dodging a pack, where that would pay | 25% | 70% | 95% |

A learner gets two thirds of the way to their best in 4.5 runs. Bots drive the newest car, pick cards almost at random, spend scrap as [`typical.ts`](src/sim/modes/typical.ts) says, never tire and never give up. A power counts as much as ten soldiers when they decide whether a crate is worth it. They don't look for close calls, so a daring player should get more out of the Skitter.

How much the curve leans on these guesses (tries at stages 5 / 8 / 10, against 1.6 / 2.3 / 2.4): reacting 40% later 1.9 / 2.9 / 2.8, 60% more lapses 3.1 / 2.9 / 3.6, aiming twice as badly 2.8 / 2.8 / 6.1, never quite average (skill 0.7) 2.5 / 3.2 / 4.4, better than average (1.5) 1.3 / 1.4 / 1.8. The order of the stages roughly holds; how hard they all are together does not.

**Only real players can tell** whether these people exist: how many beat stage 1 at once, how fast they learn, whether they read the warnings, which cards and cars they like, when they put the phone down, and whether a stage that takes three tries feels exciting or unfair.

### If the game is too hard or too easy

In this order, one at a time, then `npm run balance -- 4 career`:

1. `crowds` in the stage table ([`campaign.ts`](src/sim/modes/campaign.ts)): 0.1 less is worth about ten points more wins. The first thing to touch, for one stage or all of them.
2. `harm` in the same table: what a mistake costs. 0.1 is worth about five points. For a stage that feels unfair rather than long.
3. `PACK.carDamageEach` ([`combat.ts`](src/sim/content/combat.ts), 3): how fast a car without soldiers dies, everywhere at once. 2.5 is worth about five points.
4. `PRICES` ([`upgrades.ts`](src/sim/content/upgrades.ts)) or `SCRAP.perMinute` ([`scrap.ts`](src/sim/content/scrap.ts)): how fast someone who is stuck gets stronger.
5. Boss health in `meetings`: a tenth less takes about two seconds off a fight.

### If one of the playtest's points still stands

- **Dodging too easy:** `PACK.rushChase` (325) and `PACK.rushSpeed` (85) in [`combat.ts`](src/sim/content/combat.ts), a tenth at a time; then `PACK.grab` (36), how far aside raiders still join a fight. `PACK.spread` (1.5) makes packs wider. Check with `npm run balance -- 4 dodger:`.
- **Gates too obvious:** `CLOSENESS` in [`campaign.ts`](src/sim/modes/campaign.ts) and `lesserAdd` in [`sprint.ts`](src/sim/modes/sprint.ts); `multiplyMost` (15 / 18) for more multipliers; `rivalAdd` for how often the add beside one is better. Gates growing too fast: `GATE.steeper` (0.35), then `costPerPoint`.
- **Soldiers too weak:** `SQUAD.firepower` (9) lifts all squads, `SQUAD.growth` (0.65) big ones; take the same off `damage` in [`cars.ts`](src/sim/content/cars.ts). Too little to see: `SQUAD.shotsEach` (0.9) and `mostShots`.
- **Crates too easy:** `crateHealth` of the mode, and `tough` in [`patterns.ts`](src/sim/content/patterns.ts).
