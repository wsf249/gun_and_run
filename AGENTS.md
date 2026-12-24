# AGENTS.md: Gun and Run

Handoff notes for assistants and people. Keep them short and true; update them with the code.

**Last updated:** 2026-12-24. v0.1.2: complete from first launch to the end of the campaign, installable, works offline. The owner has played stages 1 and 2 and a sprint; v0.1.1 answered what they said (soldiers visibly shoot, raiders are harder to dodge, gates have no cap and are a real choice, crates cost something), v0.1.2 adds a store that sells help for one run. Everything else is balanced with bots only. It has sound effects; the owner will pick music later. What is left is in [`TODO.md`](TODO.md), what was planned in [`docs/V0_1_PLAN.md`](docs/V0_1_PLAN.md), binding code rules in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), every number in [`docs/wiki/`](docs/wiki/README.md), how they were balanced in [`STATS.md`](STATS.md).

## The game

A portrait browser game for phones. You steer one armored car whose squad runs alongside it, choose between pairs of gates that change the squad, fight counted packs and vehicles, and shoot crates open for powers. Ten campaign stages unlock cars, powers, endless and a one-minute sprint; scrap buys upgrades and, after stage 5, help for a single run. Vite, TypeScript, Phaser 4.3.0 (pinned), Vitest.

## Screens

`Boot` → `Garage` (home) ↔ `Map`, `Upgrades`, `Store` → `Run`; keys in [`scenes/keys.ts`](src/scenes/keys.ts). A first launch goes from `Boot` straight into stage 1. Draft, pause, unlock reveals and summary are panels inside `Run`.

- **Change screens** with `goTo(scene, key, data)` and call `behindDoors(this)` first in `preload` ([`curtain.ts`](src/view/ui/curtain.ts)). Taps are ignored while the doors close, so double taps are harmless.
- **Kit:** everything on a screen is built from [`src/view/ui/`](src/view/ui/): `Button`, `addIconButton`, `addPlate`, `addText`, `Meter`, `Pips`, `Toggle`, `Slider`, `Modal`, `ask`, `toast`. Plates are nine-slice drawings from [`art/ui.mjs`](art/ui.mjs). Teal is the way on, slate the rest, red can't be undone, purple is powers.
- **Taps:** use `onTap` (or a `Button`), never raw `pointerup`; nothing smaller than `MIN_TOUCH`. A panel that can pop up under a steering thumb stays deaf for a moment. Escape and the browser's back button go through `onBack`; without one, back leaves the page, which only the bare garage may do ([`browserBack.ts`](src/view/ui/browserBack.ts)).
- **Loading:** `#cover` in `index.html` lies over the page until `Boot` draws, and again when a file can't be had ([`cover.ts`](src/view/cover.ts)). `behindDoors` never lets a scene be created without its art; it asks the player to try again.
- **Wide screens** show the game as a strip on a steel wall drawn in CSS. Drags may begin beside it.
- **Font:** Russo One (OFL), in `public/assets/fonts/`, latin only. `Boot` waits for it, since text is painted once.
- **Menu pieces** (car on the road, stat panel, header, settings) are in [`src/view/menu/`](src/view/menu/). Menus start again on rotation and when another tab changed the save (`restartWhenStale`); a run keeps its height.

## The save

- [`src/save/`](src/save/): `SaveData` (schema, defaults, `readSave`, which repairs anything damaged), `progress` (pure changes: buy, refund, finish a run; `carsToSell` lists the other cars whose parts `Upgrades` offers to sell), `SaveStore` (memory first, written on every change), `RunBank` (pays a run's scrap exactly once), `session` (`getSave()`, `getSettings()`).
- Key `gun-and-run-save`, versioned. If the browser refuses storage the game plays on in memory. A save of the first game (`gun-and-run-meta-v1`) is swapped once for a scrap gift.
- **The store** ([`StoreScene`](src/scenes/StoreScene.ts)) pays for nothing itself: it hands `RunSetup.supplies` to `Run`, which buys all of it or nothing with `sellSupplies` in `create`, so scrap is only gone once the run is there. `RunScene.setup` never holds supplies: starting again is always without. The last basket is kept for as long as the page is open.
- **Two tabs** share one save: `update` always changes what is stored at that moment, so write changes as functions of the save they are given, never from an older copy.
- Written on menu changes, at the end of a run, on leaving one, and when the page is hidden or closed. Never per kill.
- **Settings** are asked for at the moment they matter (`getSettings().shake`). Whatever must react at once uses `onSettingsChange`. The smoke test fights an elite with everything on and everything off.

## Runs

- **Rules** live in [`src/sim/run/`](src/sim/run/); [`Run`](src/sim/run/Run.ts) is the only entry point: `step(dtMs, { targetX })`, `choose(cardIndex)`, readable parts (`squad`, `gates.list`, …) and `drainEvents()`. Same seed and calls = same run.
- **Numbers** live in [`src/sim/content/`](src/sim/content/) (cars, powers, combat, enemies, patterns, scrap, upgrades) and [`src/sim/modes/`](src/sim/modes/). Another mode is another `ModeConfig`: scripted `beats`, a `stream` that deals patterns from shuffled decks, `meetings` (elites at set points) or an endless `rota`, and either a `finale` (barricades), a last meeting, or no end.
- **Campaign:** [`campaign.ts`](src/sim/modes/campaign.ts) has the stage table (name, look, what is new, elites, three difficulty knobs, `unlocks`). `unlockedBefore(stage)` says what a player has by then; the save stores only how many stages are beaten. A new stage gets its wiki page by itself; something new in one needs a line in `THREATS` ([`stages.ts`](tools/wiki/game/stages.ts)).
- **Road time:** `ctx.roadMs` is the clock without boss fights. Everything planned (beats, curves, elites) follows it, so the road waits while a boss is there.
- **Upgrades:** [`upgrades.ts`](src/sim/content/upgrades.ts) has levels, prices, effects and their words. A run gets `RunOptions.upgrades`; `run.reroll()` swaps the cards on offer. [`typical.ts`](src/sim/modes/typical.ts) says what a normal player owns at each stage, for bots and links. `RunResult` has win, stage, time, metres, squad peak, `reached` (0 to 1), `bossLeft`, `scrap` and `stats` (damage by source, `killsByKind`).
- **Supplies:** [`supplies.ts`](src/sim/content/supplies.ts) has what the store sells, prices, effects and words; a run gets `RunOptions.supplies`. `fitSupplies` drops whatever would do nothing for this car, before anyone pays. Soldiers from a head start are left out when the director compares the squad with its plan (`Run.paidFor`), or leaner gates would take them back within a minute. Nothing on sale may ever earn back its price: check with `npm run balance -- 7 store` after changing scrap, prices or effects.
- **World units:** x is logical px at the car, `z` is distance ahead of it. The road is the same length on every device; [`Projection`](src/view/run/Projection.ts) stretches it to the screen.
- **Which gate:** the half the middle of the car is in (`gateSideAt`). The number on a gate is exactly what you get, car and power bonuses included (`Gates.valueOf`).
- **Charging** has no cap: `pointCost` says what the next point takes, more with each one. The director makes the two sides close and puts the better one, as the squad is at that moment, on `best`.
- **Squad fire:** every shot leaves the rifle of one soldier in the crowd (`Bullet.soldier`, event `squadShot`), in turns, and hits what it meets. Soldiers on screen trail the place the rules shoot from, so `Crowd.strayOf` bends the first bit of a tracer to its shooter.
- **Packs** are wide ovals (`packSlot`, `packHalfWidth`). At the first touch `Packs` counts who reaches the squad: they fight (`stance`), the others leave as new packs that run past (`packParted`). Blasts, blades and bullets use the oval; `within` says how many raiders a circle catches.
- **Gains, losses and blows** go through [`Soldiers`](src/sim/run/Soldiers.ts): `smash` for anything that hits the squad (plates, the drone and riot shields get their say there), `lose` and `gain` for the count.
- **All damage** goes through `Combat.hit` or `Combat.blast` ([`Combat`](src/sim/run/Combat.ts)), tagged with the gun or power it counts for (`stats.damage`). A hit can empty a whole list at once (a boss dies with all its parts), so check that an entry is still there when looping over one that you are hurting.
- **Enemies** are in [`run/enemies/`](src/sim/run/enemies/): vehicles extend `Vehicles` (box, damage, death, clean-up) and only write `move`; also hazards, bombs and enemy bullets. A new one implements `TargetGroup` ([`Targets.ts`](src/sim/run/Targets.ts)) and joins `traffic` in `Run`. Its `rank` says what it is (`vehicle`, `elite`, `boss`, or `missile` for bombs and shells that can be shot down). Read `status` when moving it (`slowFactor`, `stunnedMs`, `disarmedMs`); `Combat` counts those down and applies burning. Report deaths with `ctx.felled`. It needs a name in `ENEMY_NAMES` and words for the wiki ([`enemies.ts`](tools/wiki/game/enemies.ts)). Smallest example: [`TestTargets`](tests/helpers/TestTargets.ts).
- **Bosses** are in [`run/bosses/`](src/sim/run/bosses/): each extends `BossFight`, a loop of acts with parts that can be hit, armour, and health bar sections. A fight that drags on speeds up and takes more damage, so none can stall. A new one, or a new attack, needs words in the wiki's [`bosses.ts`](tools/wiki/game/bosses.ts). While one blows up `ctx.safe` keeps the player from harm.
- **Warnings:** whoever is about to strike calls `warnings.lane` or `slant` on every step; the view draws whatever is in the list. Nothing yellow can outlive its attacker. Tests check that every boss attack can be dodged by the slowest car.
- **Who gets hit:** [`Formation`](src/sim/run/Formation.ts) knows where the squad stands. `Soldiers.sweep` costs the soldiers actually standing in a strip of the road, which is why a big squad loses more in gaps.
- **New pattern:** a row in [`patterns.ts`](src/sim/content/patterns.ts) with a difficulty; `deckOf` puts it in every deck whose player has met what is in it. Crates have decks of their own (`EASY_CRATES`, `HARD_CRATES`); a test checks that whoever goes for one gets it.
- **Cars** are rows in [`cars.ts`](src/sim/content/cars.ts). A special rule is a small class in [`CarRules.ts`](src/sim/run/CarRules.ts); [`CarGauge`](src/view/run/CarGauge.ts) draws its state behind the car.
- **The Nomad has no soldiers:** `squad.count` is then the cells in its gun. Use `squad.soldiers` for whoever stands on the road (fires, blocks, falls) and `squad.count` for the number gates change.
- **Art:** drawn as SVG in code in [`art/`](art/) (materials, outline and shading helpers in [`style.mjs`](art/style.mjs)); each entry is `name: [width, height, svg]` with 0,0 in the middle, which is also the sprite's anchor. `npm run art` packs it into `public/assets/art/` and writes the typed frame names in [`frames.ts`](src/view/art/frames.ts); commit both. It warns when a drawing touches the edge of its box.
- **Sheets:** `run` and `menu` (icons, `ui_*`, plates, `logo`) are loaded at boot; `elites`, `overlord` and road looks by the scene that needs them (`loadSheet`, `loadLook`). `addArt(scene, frame, depth)` draws a frame; frame names are unique across sheets. Sprites are stored at 2×, so scale by `ART_SCALE`. `gatePanel*`, `gateLights`, `beams` and `rain` are drawn at half size; scale them by twice that.
- **Parts:** which sprite sits where on each car, raider vehicle and boss is in [`rigs.ts`](src/view/art/rigs.ts). [`CarView`](src/view/run/CarView.ts) draws any car from its rig and a `CarPose`, so a menu can show one without a run.
- **Road looks:** `day`, `dusk`, `night`, picked by `ModeConfig.look` or `?look=`. Props, shadow direction, dust and weather per look are in [`looks.ts`](src/view/art/looks.ts), palettes in [`art/road.mjs`](art/road.mjs). Only the chosen look is downloaded (`loadLook`).
- **Gallery:** `?gallery=1` shows every sprite at game size, put together from the rigs; arrows change the page, space the road look. Check new art there on all three.
- **Views of enemies:** [`VehicleViews`](src/view/run/VehicleViews.ts), [`HazardViews`](src/view/run/HazardViews.ts), [`BossViews`](src/view/run/BossViews.ts), [`ThreatViews`](src/view/run/ThreatViews.ts) (everything yellow, bombs, bullets); their moments are in [`EnemyFlashes`](src/view/run/EnemyFlashes.ts). `RunView` passes every sim event to `RunScene`, which hands it to lessons, radio, sound and vibration in the frame that draws it.
- **The charge:** each barricade has a gap (`weakX`) that costs half; `Barricades.costOf(line)` is what it costs from where the car is, and the number drawn on it.
- **Radio:** [`Radio`](src/view/run/Radio.ts) decides when to say one of the [`radioLines`](src/view/run/radioLines.ts): short, original, never needed to play, never during lessons or while something yellow is on the road. It sits in the thumb zone, under everything yellow.
- **Vibration:** the table in [`haptics.ts`](src/view/haptics.ts). Freezes are in `RunView` and `EnemyFlashes`; short ones need a rest in between.
- **Few words:** [`Lessons`](src/view/run/Lessons.ts) shows a mode's `lessons` until the player has done them; stages already beaten show none. They lie on the road ahead, right below what they are about, because a thumb would hide them further down. "Drag to steer" comes with a finger and stays until the player has steered.
- **Picture quality:** [`quality.ts`](src/view/quality.ts) has four levels: canvas size (540, 720 or up to 1080 wide), particles, runner shadows, weather. It starts as sharp as the screen, steps down when over a third of the frames are late, and remembers. Ask `picture()` where something cosmetic could be left out; rules never read it. Everything is still placed in logical pixels: the camera is zoomed (`fitCamera`), so use `fingerX(pointer)`, never `pointer.x`.
- **Cheap frames:** `setDepth` makes the engine sort everything, so give each depth its own pool; change frames with `showFrame`. In the sim, bullets ask `Combat.firstHit`, which relies on `sightTargets` once a step.
- **Drawing:** [`RunView`](src/view/run/RunView.ts) reads state and plays events; [`Crowd`](src/view/run/Crowd.ts) draws both mobs. What a power keeps on the road is in [`PowerViews`](src/view/run/PowerViews.ts), its moments in [`PowerFlashes`](src/view/run/PowerFlashes.ts), which throttles anything that can happen many times a second. Shadows are separate sprites placed with `castShadow`. Numbers are a bitmap font made in [`digits.ts`](src/view/art/digits.ts).
- **Real seconds:** `RunScene.update` measures frame time itself. Phaser's `delta` is capped for 120 frames after a start or resume, which would slow the game on slow phones.
- **New power:** a row in `POWER_TIERS` and `POWERS`, then read `powers.tier(id)` where the number is used, or add an `ActivePower` class in [`run/powers/`](src/sim/run/powers/) and list it in [`PowerEffects`](src/sim/run/PowerEffects.ts). It also needs a row in [`watch.ts`](tools/wiki/game/watch.ts) and words for the wiki ([`powerWords.ts`](tools/wiki/game/powerWords.ts), and [`powerFields.ts`](tools/wiki/game/powerFields.ts) for a new kind of number), a `power_<id>` icon and a place in `STARTER_POWERS` or `UNLOCKED_POWERS`. Crates offer `RunOptions.unlocked` (all unless given).
- **Balance:** `npm run balance` after any number change; bots are in [`tools/balance/`](tools/balance/). `sensible` is flawless and only compares cars and powers; everyone else has a reaction delay, a slower thumb, aim error and lapses ([`people.ts`](tools/balance/people.ts): `skill` 0 is a newcomer, 1 average, 2 an expert), and careers model someone who learns. They dodge when that saves more soldiers than it gives up, and leave a crate that costs too much; `dodger` does nothing but dodge. Every rate comes with its ±: 100 runs give ±10 points, 400 give ±5. Don't tune on less than the difference you are after. What the bots assume is in [`STATS.md`](STATS.md#what-the-bots-assume).

## Sound

Everything is made in code at the start, in a worker ([`forge.ts`](src/sound/forge.ts); a few ms at a time where there is none), into 4.3 MB of buffers. There are no audio files.

- [`patches.ts`](src/sound/patches.ts) says how each sound is made ([`synth.ts`](src/sound/synth.ts) has the layers), [`sounds.ts`](src/sound/sounds.ts) how loud it is, its priority, how many may play and what it ducks, and [`cues.ts`](src/sound/cues.ts) which event plays what, with a line for every event. Guns and the low-health alarm are read off the run in [`RunSounds`](src/sound/RunSounds.ts).
- **Order:** what the first tap needs is made first (`installSound`), as a slow phone takes seconds for all.
- **A new sound:** a patch, a row in `SOUNDS`, a cue. Levels are loudness, and rendering sets it, so gains inside a patch are only relative. Tunes stay in C major. Outside a run call `playSound(id)`; a `Button` clicks by itself unless `silent`.
- **Check it:** you can't hear, so run `npm run sound -- /tmp/sounds` for numbers, WAVs, a picture of every sound, and five minutes of bots through the real desk. `?gallery=sound` has a button for each. Tests check loudness, clipping, phone speakers and that important sounds differ.
- **At once:** [`Voices`](src/sound/Voices.ts) decides who may play, [`Desk`](src/sound/Desk.ts) has the buses, ducking and the limiter.
- **Browsers:** [`GameSound`](src/sound/GameSound.ts) opens the context on the first tap, wakes it after calls and other tabs, and stays silent where audio is refused. Phaser's own sound is off.
- **Music:** put a file in `public/music/` and name it in `TRACK` in [`music.ts`](src/sound/music.ts). The slider appears, big moments duck it, and layers can join at elites and at the last boss.

## Offline and updates

- [`offline/sw.js`](offline/sw.js) keeps one whole version in a cache; [`offline/plugin.mjs`](offline/plugin.mjs) gives it the list of files and checksums after every build. Files in `public/` are included by themselves; `LEFT_OUT` names what isn't.
- [`src/offline.ts`](src/offline.ts) registers it a few seconds after the start (never in frames, on debug links that skip ahead, or without `https`), and lets a waiting version take over at launch, before anything is drawn. A tab in the middle of a run reloads at its next `goTo`. What players notice is in [`GITHUB_PAGES.md`](GITHUB_PAGES.md).
- Icons and the picture for shared links are drawn in [`art/app-icon.mjs`](art/app-icon.mjs).

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` / `npm run build` / `npm run preview` | Dev server / type check and production build / serve `dist/` |
| `npm test` | Vitest, no browser |
| `npm run smoke` | Plays the built game in headless Chromium with real taps (about a minute): first launch to an upgrade and stage 2, a sprint, the store, the end of the campaign and endless with a bot steering by touch, a boss, no storage, an old save, sound, all settings on and off, offline, a new version, the back button, a failed download. Build first; needs a globally installed Playwright (`NODE_PATH`); not in CI |
| `npm run career` | Bots play whole campaigns through the real screens, by touch: upgrades, new cars, sprints, endless; checks every save, unlock and best (about 7 minutes; `-- 2 1.3` is two players of skill 1.3). Needs a build and Playwright like the smoke test |
| `npm run balance` | Bots play all modes and print tables with error bars (about 30 s). `-- 5` plays five times as many and, from 3 on, adds the slow sections; `-- 8 career`, `cars`, `endless`, `store`, `people`, `pick`, `pacing` prints only sections with that word in the title. `choices`, `dodger:` and `thinking` show what becomes of gates, crates and packs, and who does the damage |
| `npm run sound -- <folder>` | Measures every sound and the mix, and writes WAVs and a contact sheet there (about 15 s). Needs Playwright like the smoke test |
| `npm run art` | Redraws `public/assets/art/` and the wiki's pictures from `art/` after changing a drawing; `-- wiki` only the pictures |
| `npm run wiki` | Brings `docs/wiki/` up to date with the tables. `-- updated`, `still-true` and `approve` are under [Conventions](#conventions) |

CI runs tests and build on every push; `main` is deployed to GitHub Pages ([`GITHUB_PAGES.md`](GITHUB_PAGES.md)).

## Debug links

Read from the URL by [`debugParams.ts`](src/debug/debugParams.ts); invalid values are ignored. Any link that skips ahead or changes a run neither reads nor writes the player's save. Example: `/?play=stage&stage=7&car=nomad&powers=tesla_coil:3,recruiter&god=1&debug=1`

| Parameter | Effect |
|---|---|
| `save=stage7` | The whole game as someone who has just reached stage 1–10; `save=new` a first launch, `save=done` a finished campaign |
| `play=sprint`, `stage`, `endless` | Straight into a run. Without `save=` everything the stage allows is open and nothing is upgraded |
| `stage=7` | Which stage, 1–10 |
| `boss=hive` | Straight to `plow`, `fangs`, `hive` or `overlord`; with `play=stage&stage=9`, as strong as in the latest stage up to 9 that has it |
| `enemy=bomber` | One threat over and over: `rammer`, `hazards`, `shieldTruck`, `bomber`, `leaper`, `chainPair`, `drumTruck`, `weaver`, `slidingGates` |
| `car=nomad` | `rustbucket`, `skitter`, `mule`, `longhorn`, `nomad` |
| `powers=tesla_coil:3,recruiter` | Starting powers, level 1–3, as many as there are slots |
| `slots=5`, `squad=40` | Power slots 1–5; starting soldiers or cells 0–90 |
| `t=170` or `t=2:50` | Start time, up to 5:00 |
| `god=1` | Hits cost no health (soldiers still fall) |
| `seed=7` | Seed for every run on this page. Still saves |
| `look=dusk` | Road look `day`, `dusk` or `night`. Still saves |
| `quality=1` | Picture quality 0–3, fixed instead of following the device. Still saves |
| `gallery=1`, `gallery=sound` | Every sprite at game size instead of the game; a button for every sound |
| `debug=1` | FPS, object count and last seed; sets `window.__game`. Still saves |

## Where things are

| Path | Role |
|---|---|
| [`src/sim/`](src/sim/) | All rules, free of Phaser and the browser: `run/`, `content/` (tables), `modes/` |
| [`src/save/`](src/save/) | The player's save and settings |
| [`src/sound/`](src/sound/), [`tools/sound/`](tools/sound/) | Sound effects and the music slot; the page behind `npm run sound` |
| [`src/view/art/`](src/view/art/) | Sheets, frame names, rigs, looks, palette, sprite helpers |
| [`src/view/run/`](src/view/run/) | Everything a run draws, its HUD and its panels |
| [`src/view/menu/`](src/view/menu/), [`src/view/ui/`](src/view/ui/) | Pieces of the menus; the interface kit |
| [`src/view/`](src/view/) | `layout` and `viewport` (720 wide, 1280–1600 high, safe areas), `leaving`, `haptics`, `input/DragSteering` |
| [`src/scenes/`](src/scenes/) | One file per screen, wiring only |
| [`offline/`](offline/), [`src/offline.ts`](src/offline.ts) | Service worker, what fills it in, and the page's side of it |
| [`art/`](art/), [`scripts/art.mjs`](scripts/art.mjs) | Drawings as code, and what packs them |
| [`tools/balance/`](tools/balance/) | Bots and tables; also used by the soak tests and, through [`scripts/lib/`](scripts/lib/), to play the real game |
| [`docs/wiki/`](docs/wiki/README.md), [`tools/wiki/`](tools/wiki/) | The wiki, and what writes it: `core/` knows nothing about this game, `game/` reads the tables. The plan is in [`docs/WIKI_PLAN.md`](docs/WIKI_PLAN.md) |

## Conventions

- Gameplay time is the run's clock, never `scene.time`; gameplay randomness is the run's `Rng`. Cosmetics may use both `scene.time` and `Math.random`.
- Positions come from `getLayout()`; keep everything inside `safe`; never store a height at module load.
- After `acquire()` from a pool set every field you rely on.
- Phaser classes have many fields already (`on`, `next`, `length`, `state`): name your own differently when extending `Container`.
- **Wiki:** `docs/wiki/` describes the game as players see it. `npm test` fails while it doesn't.
  - **Changed a number, a name or the version:** `npm run wiki`, and commit the result.
  - **Changed code in `src/sim/run/`:** the test names the pages that describe it. Read them. Wrong words: change them (in the page if written by hand, else in `tools/wiki/game/`), then `npm run wiki -- updated <page>`. Still right: `npm run wiki -- still-true <page> "<reason>"`. A new file goes to its page, or to `UNSEEN`, in [`watch.ts`](tools/wiki/game/watch.ts).
  - **Writing:** never between `wiki:begin` and `wiki:end`. No typed numbers: use a fact (`<!-- fact:key --><!-- /fact -->`, keys in [`facts.ts`](tools/wiki/game/facts.ts)). Never the game's name. What only bots have shown says so.
  - **Approving:** only when the owner has said in their own words that a page is right, `npm run wiki -- approve <page>`. Never on your own judgment. Tell the owner which hand-written pages you changed.
  - **New car, power, enemy or boss:** also its picture in [`pictures.ts`](tools/wiki/game/pictures.ts), then `npm run art -- wiki`.
