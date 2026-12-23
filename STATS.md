# STATS.md: the numbers

What players feel, as it is in the code. The code wins: [`src/sim/content/`](src/sim/content/) and [`src/sim/modes/`](src/sim/modes/). Update this file in the same change, and check with `npm run balance`. Curves are straight lines between the points given; squad, raider, crate and gate numbers are the sprint's unless they say otherwise.

**Targets**, for the `average` bot with what `npm run balance` gives it: stages 1 to 3 on the first try or two, later ones in about 1.5 to 4 tries, a first endless run of 3 to 6 minutes, squads that peak at 30 to 60 and halve at least once, no power above about 40% of the damage.

## Squad

| What | Value |
|------|-------|
| Soldiers | Start 10, cap 60 (Mule 80) |
| Squad fire | 2.175 damage/s per soldier (40 ≈ the Rustbucket), 6 volleys/s in 3 streams, 5 from 25 soldiers |
| Overdrive | Fire rate ×1.6 for 0.13 s per soldier over the cap, up to 6 s |
| Road speed | 235 units/s; 420 in the charge. Sight 1040, gun range 940 |

## Cars

| Car | Health | Steering | Gun | Damage/s | Special rule |
|-----|--------|----------|-----|----------|--------------|
| Rustbucket | 100 | 1500 | 2 × 5.44, 8/s | 87 | +2 on add gates |
| Skitter | 90 | 2100 | 7 pellets × 7.4 in a cone of ±0.24 rad, 2.6/s, range 620, 35% damage at full range, 20% crits ×2 | 135 (162 with crits) if all hit up close | Close calls: something passes within 95 of the squad, or dies within 330: +14% damage each, up to 5. Any hit takes them all |
| Mule | 150 | 640, wide | 2 rockets × 27, blast radius 95, 1.35/s | 73, up to ×2 on big packs | Cap +20; runs over packs of 10 or fewer; raiders hurt it 20% less |
| Longhorn | 110 | 1200 | 6.4, 20/s spun up | 38 → 128 | 30% fire rate until spun up: 2.2 s in place, lost in 0.42 s of leaving. Within 62 of a spot that follows the car at 70/s counts as in place |
| Nomad | 130 | 1800 | 42, 1.5/s, pierces everything | 63 → 184 at 60 cells | Gates give cells: +3.2% gun damage each. Raiders knock out 0.5 cells each and do 20% of the usual damage. Each cell over the cap repairs 0.7 |

## Enemies and crates

| What | Value |
|------|-------|
| Raider | 22 health (campaign and endless: 22 → 58 over 4:00); runs 45/s faster than the road, chases sideways at 130/s within 600 |
| Clash | One for one over 0.5 s (at least 14 trades/s); an unblocked raider costs the car 3 health |
| Pack size | 10 at 0:00, 20 at 0:16, 30 at 0:24, 36 at 0:35, 30 at 0:39, 34 at 0:48, 60 at 0:51, 40 at 0:55; × pattern size (0.45–1.4) × ±10% × lean 0.5–1.45 (square root of squad / intended squad) |
| Blasts | Hit a pack for up to twice their damage, at 40 raiders or more |
| Rammer | 230 → 420 health, 1.5 s warning, crushes 8 soldiers, 25 car damage if the car is in the lane; destroying it repairs 20 |
| Crate | 300 / 400 / 500 health; unbroken it costs 5 soldiers, or 15 car health with none left |

## Gates

| What | Value |
|------|-------|
| Add | 3 → 8 over 50 s, × budget 0.6–1.6 ((intended / actual squad)^0.75) × ±15%; the lesser add is 30% of it |
| Subtract | 4 → 12, ±20% |
| Charging | 40 → 80 damage per point; adds rise by up to 3, subtracts up to the same number positive |
| ×2 | At most one before the last, and only for squads up to 28; otherwise a larger add |
| ÷2 | Rounds up |
| Intended squad | 10 at 0:00, 18 at 0:12, 32 at 0:30, 40 at 0:50 |

## Powers (levels 1 / 2 / 3; the sprint starts them at 2 with 3 slots, longer modes at 1 with 5)

| Power | Numbers |
|-------|---------|
| Plating | 1 / 2 / 3 plates, one back every 13 / 11 / 9 s. A plate takes one smash (rammer, crate, bomb, raiders at the car) or 5 / 6 / 7 off a barricade; level 3: 130 damage within 230 when it breaks |
| Saw Blades | 110 / 170 / 190 damage/s within 26 / 30 / 30 of the squad; level 3: another 150 within 84 |
| Oil Fire | A car hit leaves a patch every 0.9 / 0.75 / 0.65 s: 34 / 54 / 66 damage/s for 2.2 / 2.6 / 2.8 s; level 3 spreads within 150 |
| Volatile Cargo | 14 / 18 / 22% of kills drop a mine: 46 / 66 / 74 damage within 95 / 105 / 110; level 3: mines within 230 follow, each 30% stronger |
| Nitro Lance | 190 / 260 / 290 damage/s for 1.5 / 1.8 / 2 s every 6 / 5.6 / 5.2 s, 430 / 500 / 940 long; level 3 also ignites |
| Tesla Coil | 2 × 24 every 1.5 s / 3 × 28 every 1.25 s / 4 × 30 every 1.15 s with a 0.5 s stun |
| EMP Pulse | Every 8 / 7 / 6.2 s: 35 / 50 / 65 damage and 45 / 50 / 55% slower for 2.6 / 3 / 3.1 s; level 3 disarms vehicles |
| Salvage Crew | 0.5 / 0.8 / 1 health per kill (a vehicle counts as 12), at most 3 / 5 / 6 a second; level 3: up to 50 extra as a shield that fades by 1.5 a second |
| Ram Plate | 100 / 160 / 230 damage to whatever runs into you, once per 1.5 s and target; 1 / 1 / 2 off every barricade; level 3: what that kills costs nothing |
| Recruiter | +1 soldier per 15 / 9 / 6 kills; level 3: +4 per vehicle, +10 per elite |
| War Drums | Squad fire rate +1 / 1.6 / 2% per soldier; level 3: Overdrive lasts twice as long |
| Last Stand | Each fallen soldier deals 11 / 15 / 19 within 130 / 150 / 210; level 3 halves raiders' speed for 1.2 s |
| Field Medic | 20 / 35 / 45% of soldiers lost on the road return after 0.9 s; level 3: red gates take half |
| Riot Shields | Take the first 2 / 4 / 6 losses from each pack; level 3 stops bullets |
| Molotovs | Every 3 / 2.6 / 2.6 s: 30 / 45 / 45 on impact, then 50 / 72 / 76 damage/s; level 3 throws two |
| Sharpshooters | One shot per 10 soldiers every 1.9 / 1.7 / 1.5 s at the toughest enemy: 22 / 28 / 33; level 3 pierces |
| Gate Jammer | Charging ×1.6 / 2.2 / 2.8, cap +3 / 6 / 9; level 3 can turn ×2 into ×3 |
| Extra Barrel | +30 / 50 / 70% of the car gun's damage, as extra shots |
| Ricochet | Car shots bounce for 35 / 55 / 55% within 330 / 380 / 420; level 3 bounces twice |
| Executioner | +50 / 80 / 110% on vehicles, crates, barricades, elites and bosses; level 3 finishes elites below 10% |
| Side Guns | Two turrets, each 3 / 3.6 / 4.5 shots/s × 9 / 12 / 14; level 3 hits missiles |
| Mortar Crew | 62 every 2.6 s / 84 every 2.2 s / 84 plus 3 × 30 every 2.2 s |
| Drone Wingman | 4 / 5 / 6 shots/s × 7 / 9 / 10; level 3 blocks a smash every 9 s |

A power alone never does more than about 40% of a run's damage. With nothing left to raise, cards offer +8 soldiers (or cells), a full repair, or +5% to all damage.

Starters and unlocks: `STARTER_POWERS` (12) and `UNLOCKED_POWERS` (11) in [`powers.ts`](src/sim/content/powers.ts).

## Raider vehicles, hazards and variants

Numbers in [`enemies.ts`](src/sim/content/enemies.ts). Health is a multiple of the mode's `vehicleHealth` at that time (campaign: 200 at 0:00, 330 at 1:00, 660 at 4:00, × the stage's toughness).

| What | Health | Does |
|------|--------|------|
| Shield truck | Plate 1.9, body 1.15 | Holds 520 ahead for 5.6 s, following the car at 150/s; the plate stops shots from ahead unless it is turning. Then 1.25 s warning and a charge: up to 8 soldiers, 22 car |
| Chain pair | 0.95 each | Chain over two lanes: up to 12 soldiers, 24 car. Either car's death drops it |
| Bomber | 1.15 | 5 bombs, one every 2.5 s, 1.35 s in the air, radius 98: up to 7 soldiers, 16 car. A bomb has 24 health |
| Drum truck | 1.35 | 11 s: raiders run 95/s faster and chase 1.6× as well; calls a pack of 32% size every 3.4 s |
| Wreck / mine / wall | 0.8 / 0.12 / – | Up to 8 soldiers, 18 car / 5 soldiers, 12 car / everyone outside the gap, 20 car |
| Leapers | As raiders | Jump 175 aside every 1.5 s; bullets miss them for 0.42 s |
| Weavers | As raiders | Sway 165 to either side in 2.6 s |
| Sliding gates | – | The line moves 165 to either side in 4.2 s |

Destroying a vehicle repairs 10 (rammer 20). At most 3 vehicles hold in front of you at once.

## Bosses

Fights speed up (3% a second, up to 2×) and take 7% more damage a second after 28 s (The Overlord: 62 s). Beating one repairs half the car and offers a power; the next gate arrives about 7 s later.

| Boss | Attacks | Weak point |
|------|---------|------------|
| The Plow | Wrecks down two of three lanes, 1.3 s warning, up to 8 soldiers and 18 car each; twice below half health | Engine open for 3.5 s after each push; otherwise 30% damage |
| Twin Fangs | 10 bullets down your lane, 1.05 s warning; both cars every third turn. The survivor is 30% faster and charges: 9 soldiers, 22 car | None; two separate cars |
| The Hive | A pack of 42% size from each door in turn. Without doors it slams half the road, 1.3 s warning: 12 soldiers, 24 car | Doors 19% of its health each, 45% damage while closed; hull 20% until all are gone |
| The Overlord | Turrets (30% of its health): bullets along marked lines. Bomb rack (32%): salvos on two of three lanes, then mines. Cab (38%): slams like The Hive, 12 soldiers, 26 car | Rack and engine 35% damage while closed |

## Campaign

Stage table in [`campaign.ts`](src/sim/modes/campaign.ts); time is road time, boss fights come on top. `crowds` multiplies packs, `toughness` health, `harm` what blows cost.

| Stage | Look | New | Elites (health) | crowds / toughness / harm | Unlocks |
|---|---|---|---|---|---|
| 1 Last Exit | day | – | Plow 1:20 (2,000) | 1.1 / 1 / 1 | sprint, last_stand |
| 2 Rust Flats | day | rammer | Fangs 1:40 (2,300) | 1.1 / 1.1 / 1.05 | skitter, riot_shields |
| 3 Boneyard Mile | day | hazards | Hive 2:00 (1,700) | 1.25 / 1.15 / 1.15 | drone_wingman, molotovs |
| 4 Red Canyon | dusk | shieldTruck | Plow 2:15 (2,400) | 1.65 / 1.45 / 1.6 | mule |
| 5 Falling Sky | dusk | bomber | Fangs 2:30 (2,100) | 1.7 / 1.5 / 1.6 | endless, ram_plate |
| 6 Ambush Ridge | dusk | leaper | Plow 1:15 (1,500), Hive 2:45 (2,300) | 1.6 / 1.5 / 1.55 | longhorn, oil_fire |
| 7 Chainlink Pass | night | chainPair | Fangs 1:25 (1,900), Plow 3:00 (2,400) | 1.4 / 1.5 / 1.5 | executioner, nitro_lance |
| 8 Drumfire Valley | night | drumTruck | Hive 1:30 (1,500), Fangs 3:15 (3,200) | 1.3 / 1.45 / 1.45 | nomad |
| 9 Storm Front | night | slidingGates, weaver | Plow 1:35 (2,800), Hive 3:30 (3,100) | 1.18 / 1.45 / 1.42 | sharpshooters, volatile_cargo |
| 10 Kingbreaker | night | – | Fangs 1:25 (2,200), Hive 3:00 (3,000), Overlord 3:55 (11,500) | 1.05 / 1.4 / 1.35 | emp_pulse |

Start 5 soldiers, cap 60, 5 slots, a gate pair about every 6 s, a crate about every 22 s.

## Upgrades

[`upgrades.ts`](src/sim/content/upgrades.ts). Five levels each; a refund pays back the full price. The sprint ignores all of them but Scrap finder.

| Track | For | Each level | Prices |
|---|---|---|---|
| Weapon | one car | +8% gun damage | 50, 110, 200, 340, 600 |
| Armor | one car | +8% health | the same |
| Steering | one car | +6% steering speed | × 0.6 |
| Special rule | one car | Rustbucket: +1 on add gates. Skitter: +2 points of damage per close call. Mule: runs over packs 2 larger. Longhorn: 0.2 s less to spin up. Nomad: +0.15 points of damage per cell | × 0.8 |
| Starting squad | all cars | +1 soldier or cell | × 1 |
| Squad limit | all cars | +2 | × 0.8 |
| Rerolls | all cars | +1 a run | × 1.2 |
| Scrap finder | all cars | +8% scrap | × 1 |

Everything together costs 27,300. Someone who only plays on has earned about 94 scrap by stage 2, 510 by stage 5, 1,960 by stage 10 and 2,390 at the end (`TYPICAL_SCRAP` in [`typical.ts`](src/sim/modes/typical.ts), used by the bots and by `save=` links; measured with `npm run balance -- 1 career`). Spent as usual that is about 3% weapon and armor a stage. An old save is swapped for 150 scrap.

## Endless

Start 8. An elite every 60 s of road: Plow 2000, Fangs 1500, Hive 1300, Overlord 3000 health, × 1.42 per elite met, tempo +5% each up to 1.7. From 0:30 all health rises 24% a minute and blows cost 18% more a minute, compounding. The score is metres (20 road units each).

## Scrap

0.1 a raider, 3 a vehicle, 4 a crate, 15 a boss, 6 a minute, 3 a barricade line; winning stage n adds 40 + 12 × (n − 1). Losing or leaving keeps everything but the win.

## Charge and score

15 lines, 250 units apart, costing 4, 7, 10 … 46 soldiers. 30 damage takes one off a line, down to half its cost. Each line has a cracked gap, 144 wide: with the middle of the car in it the line costs half of what is left. The next gap is 70 to 175 to either side, 0.6 s away. Luck hits a quarter of them, the average bot nine in ten, which is worth about 2.5 lines. Without soldiers the car pays 12 health per point.

Score = 10 per second (up to 1:00) + 5 per raider + 100 per vehicle + 100 per crate + 300 per line, counting the paid share of the line that held.
