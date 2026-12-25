# STATS.md: behind the numbers

What the numbers aim at, how they work together, and what was measured. The numbers themselves are in the [wiki](docs/wiki/README.md), which `npm run wiki` writes from the code. After a balance change run that and `npm run balance`; update this file when a formula, a target or a measurement below changes.

**Targets:** a new player beats stage 1 at the first try four times in five and stage 2 within two; stages 3 to 5 take 1.3 to 2.5 tries, 6 to 10 about 2 to 4, and none about 1.5 tries more than the one before; a first endless run lasts 3 to 5 minutes; squads peak at 30 to 60 and halve at least once; no power does more than about 35% of the damage; the cars win about equally often. Since the first playtest also: soldiers do 40 to 50% of the damage in stages 1 to 3 and above 30% later; someone who only dodges gets past about a third to a half of the packs; most gates are still rising when they arrive; from stage 3 on the side that promised more at first is taken in 60 to 75% of pairs, and 60 to 75% of the crates are broken. How it measures up is under [Measured](#measured).

## Where the numbers are

The [wiki](docs/wiki/README.md) has every number a player can feel, written from the code by `npm run wiki`. This file keeps what the wiki leaves out.

| Looking for | Page | Table in the code |
|---|---|---|
| Cars | [Cars](docs/wiki/cars/README.md) | [`cars.ts`](src/sim/content/cars.ts) |
| Powers, levels 1 to 3 | [Powers](docs/wiki/powers/README.md) | [`powers.ts`](src/sim/content/powers.ts) |
| Gates | [Gates](docs/wiki/gates.md) | [`combat.ts`](src/sim/content/combat.ts), [`campaign.ts`](src/sim/modes/campaign.ts), [`sprint.ts`](src/sim/modes/sprint.ts) |
| Crates, cards, boosts | [Crates](docs/wiki/crates.md) | the same |
| Raiders, vehicles, hazards | [Enemies](docs/wiki/enemies/README.md) | [`enemies.ts`](src/sim/content/enemies.ts), [`combat.ts`](src/sim/content/combat.ts) |
| Bosses | [Bosses](docs/wiki/bosses/README.md) | [`enemies.ts`](src/sim/content/enemies.ts) |
| Stages, elites, unlocks | [Stages](docs/wiki/stages/README.md) | [`campaign.ts`](src/sim/modes/campaign.ts) |
| Endless; the sprint, its charge and score | [Modes](docs/wiki/modes/README.md) | [`endless.ts`](src/sim/modes/endless.ts), [`sprint.ts`](src/sim/modes/sprint.ts) |
| Upgrades, the store, scrap | [Upgrades](docs/wiki/upgrades.md), [Store](docs/wiki/store.md), [Scrap](docs/wiki/scrap.md) | [`upgrades.ts`](src/sim/content/upgrades.ts), [`supplies.ts`](src/sim/content/supplies.ts), [`scrap.ts`](src/sim/content/scrap.ts) |

## Behind the pages

What the pages leave out, for whoever changes the numbers. Units are those of the code: 20 to a metre.

- **Squad fire** is 9 × soldiers^0.65 damage a second: 26 for 5 soldiers, 40 for 10, 73 for 25, 129 for 60; about 32 soldiers match the Rustbucket. The squad fires 5 + 0.9 a soldier shots a second, at most 78, past which each hits harder. Outer soldiers aim a fifth of the way inwards, so some pass a narrow target.
- **Reach:** sight is 1040 ahead, guns reach 940, except the Skitter's (740).
- **Formation:** 1.5 times as wide as deep: 20 raiders are about 200 of the road's 660 wide, 40 about 275, 60 about 330.
- **Fights** go at 14 trades a second or more, however small the sides.
- **Pack size** is the mode's curve × the pattern's size (0.45 to 1.4) × ±10% × a lean towards what the squad can take: the square root of squad / intended squad, from 0.5 to 1.6 (sprint: 1.45).
- **Add gates** are the mode's curve × (intended / actual squad)^0.75, from 0.35 to 1.3 (sprint: 0.6 to 1.6), ± 15%; subtracts are ± 20%. For a squad ahead of plan, points of green gates cost (actual / intended)^0.4 as much. The intended squad is `intendedSquad` of the mode: 5 → 44 over 4:00 on the long road, 10 → 40 over 50 s in the sprint.
- **Pace:** a gate pair about every 6 s and a crate about every 22 s in the campaign. The road brings one more plain pair if it would lie empty for over 4 s before an elite; after one, the next gate arrives about 7 s later. At most 3 vehicles hold in front of you at once.
- **Crates that ask for something** (from stage 3 on, and the last two of the sprint) stand right before the lesser or the red gate (0.4 s, no way back), behind a pack (60% health), or with a pack right behind them (75%).
- **Stages** scale the long road with `crowds` (pack size), `toughness` (health of raiders and vehicles in full, of crates by 30% of it, the damage a gate takes per point by 35%; bosses have their own health in `meetings`) and `harm` (what blows cost). These knobs are steep: a tenth more on all three turns a stage that is won four times in five into one that is won every other time.
- **Raiders called late in a boss fight** are softer to match the damage bonus, so a wall of them can't hold for ever.
- **Powers at level 3:** Oil Fire spreads within 150. Volatile Cargo's mines set off others within 230, each 30% stronger than the last. Salvage Crew's shield fades by 1.5 a second. Ram Plate hits the same target at most every 1.5 s (at any level).
- **The charge:** the next line is 0.6 s away. Luck hits a quarter of the gaps, the average bot nine in ten, which is worth about 2.5 lines. The line that holds still scores for the share that was paid.

## What scrap is worth

Someone who only plays on has earned about 95 scrap by stage 2, 710 by stage 6, 2,230 by stage 10 and 2,800 at the end (`TYPICAL_SCRAP` in [`typical.ts`](src/sim/modes/typical.ts), used by the bots and by `save=` links; measured with `npm run balance -- 4 career`). Spent as usual that is about 4.5% weapon and armor a stage. Losing pays too, so whoever is stuck gets stronger: a weaker player (skill 0.7) who wins stage 7 three times in ten wins it four in ten after about five more runs' scrap. Even with everything bought that player still loses stages 7 and 8 four times in ten, so nothing plays the game for you.

Endless pays more for everything because it has no win to pay for: about 55 a minute for the average player, like the campaign (55 to 62) and the sprint (67). A save of the first game is swapped for 150 scrap.

## What the store is worth

It opens where tries start to go up. No revive, and nothing that pays scrap. Gates and packs don't lean against the soldiers of a head start; when they did, even 24 more were worth nothing.

Everything on sale costs about as much as three and a half good runs or five to six of someone who is stuck. Measured with `npm run balance -- 10 store`: the same seeds with and without, stages 6 to 10 (300 pairs) and endless (240), by bots who are after six powers of their own fancy. *Upgrades* is the same sum spent in the garage instead, which stays:

| Points of stages won | Nothing | Power | Order | Soldiers | Plates | Rerolls | Leave out | Everything | Upgrades |
|---|---|---|---|---|---|---|---|---|---|
| Weak (skill 0.5) | 21% | +9 ±6 | −2 ±5 | +12 ±6 | +8 ±3 | −1 ±3 | −2 ±5 | +30 ±7 | +12 ±5 |
| Learner (0.8) | 41% | +9 ±7 | +2 ±6 | +6 ±6 | +12 ±4 | +1 ±4 | +2 ±7 | +34 ±7 | +15 ±6 |
| Learner after the strongest powers | 60% | +24 ±6 | +17 ±7 | +13 ±6 | +13 ±4 | +1 ±4 | +1 ±7 | +36 ±6 | +18 ±6 |
| Average (1) | 61% | +16 ±6 | −1 ±6 | +10 ±6 | +10 ±3 | +1 ±4 | +1 ±7 | +25 ±6 | +13 ±6 |
| Expert (2) | 92% | +2 | 0 | +1 | +2 | 0 | +2 | +6 ±3 | 0 |

- **An order is worth what the ordered power is worth:** nothing for a random one, +17 points for the best. Rerolls and leaving powers out help a build come together, but not win rates a bot could show.
- **Nothing pays for itself.** Longer and more often won runs bring back at most 22 scrap of every 100 in the campaign and 58 in endless (a learner after the strongest powers, leaving three out; up to 89 at the edge of the error), 8 and 22 for everything together. Measured again on 2026-12-25 with `-- 4 store` and `-- 10 "store, endless"`; the table above is from before that.

## Measured

With `npm run balance`, December 2026, after the first playtest; ± is a 95% interval. Tries per stage of a player who starts as a newcomer and learns, and of one who is average from the start (96 careers each, about 50 minutes of play):

| Stage | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Learner | 1.0 | 1.0 | 1.1 | 1.6 | 1.7 | 1.5 | 1.9 | 2.4 | 1.8 | 2.6 ±0.4 |
| Average | 1.0 | 1.0 | 1.0 | 1.1 | 1.2 | 1.2 | 1.5 | 2.1 | 1.9 | 2.4 ±0.4 |

On 2026-12-25 sweeping blows stopped taking more soldiers than stand in their way. Before and after, 64 careers each: no stage moved by more than the error (learner 1.6 to 1.4 tries at stage 4, 2.4 to 2.1 at 8, 1.6 to 2.1 at 9), and the campaign still takes about 50 minutes. The tables here are from before.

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
