# AGENTS.md — Gun and Run

This file is **handoff context for AI assistants and humans**. Update it when the stack, folder layout, or product scope changes in ways that would confuse the next session.

**Last updated:** 2026-12-23 (v0.1 phase 2: the owner approved the squad idea and the art style. All art, five cars, 23 powers, every enemy, four bosses, the ten-stage campaign, endless and the sprint are in and play through; the garage, unlock saving, upgrades, the full run summary and sound are not). The v0.1 rebuild is specified in [`docs/V0_1_PLAN.md`](docs/V0_1_PLAN.md) with binding code rules in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md); the section on the new core describes it, the rest the legacy game.

> **v0.1 rebuild in progress.** Read [`docs/V0_1_PLAN.md`](docs/V0_1_PLAN.md) (what to build) and [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) (how the code is shaped) before changing anything. Where they conflict with the rest of this file or with `gun_and_run_game_summary.md`, they win.

---

## Product

- **Working title:** Gun and Run  
- **Pitch:** 2D lane-based roguelite shooter (avenue-shooter movement + Vampire Survivors–style buildcraft). Full vision is in [`gun_and_run_game_summary.md`](gun_and_run_game_summary.md).  
- **Shipping intent (long-term):** browser beta first; later Steam (Electron/Tauri) and mobile (e.g. Capacitor). Same web core.

---

## The new core: sprint, campaign and endless (v0.1)

Lead a squad through gate pairs, fight counted packs and raider vehicles, shoot crates open for powers, beat elites. All three modes run in [`RunScene`](src/scenes/RunScene.ts) (`'Run'`), started with a `RunSetup` (`mode`, `stage`, `car`). The title has plain temporary buttons for them until the garage replaces it. Numbers: [`STATS.md`](STATS.md#sprint-v01-core).

- **Rules** live in [`src/sim/run/`](src/sim/run/); [`Run`](src/sim/run/Run.ts) is the only entry point: `step(dtMs, { targetX })`, `choose(cardIndex)`, readable parts (`squad`, `gates.list`, …) and `drainEvents()`. Same seed and calls = same run.
- **Numbers** live in [`src/sim/content/`](src/sim/content/) (cars, powers, combat, enemies, patterns, scrap, upgrades) and [`src/sim/modes/`](src/sim/modes/). Another mode is another `ModeConfig`: scripted `beats`, a `stream` that deals patterns from shuffled decks, `meetings` (elites at set points) or an endless `rota`, and either a `finale` (barricades), a last meeting, or no end.
- **Campaign:** [`campaign.ts`](src/sim/modes/campaign.ts) has the stage table (name, look, what is new, elites, three difficulty knobs, `unlocks`). `unlockedBefore(stage)` says what a player has by then; nothing saves unlocks yet, so the scene derives a stage's powers from it.
- **Road time:** `ctx.roadMs` is the clock without boss fights. Everything planned (beats, curves, elites) follows it, so the road waits while a boss is there.
- **For the garage:** `RunOptions.upgrades` ([`upgrades.ts`](src/sim/content/upgrades.ts)) takes multipliers for weapon, armor and speed, plus extra start squad and cap. The balance bots assume about +3.5% weapon and armor per stage. `RunResult` has win, stage, time, metres, squad peak, `bossLeft`, `scrap` and `stats` (damage by source, `killsByKind`).
- **World units:** x is logical px at the car, `z` is distance ahead of it. The road is the same length on every device; [`Projection`](src/view/sprint/Projection.ts) stretches it to the screen.
- **Which gate:** the half the middle of the car is in (`gateSideAt`). The number on a gate is exactly what you get, car and power bonuses included (`Gates.valueOf`).
- **Gains, losses and blows** go through [`Soldiers`](src/sim/run/Soldiers.ts): `smash` for anything that hits the squad (plates, the drone and riot shields get their say there), `lose` and `gain` for the count.
- **All damage** goes through `Combat.hit` or `Combat.blast` ([`Combat`](src/sim/run/Combat.ts)), tagged with the gun or power it counts for (`stats.damage`).
- **Enemies** are in [`run/enemies/`](src/sim/run/enemies/): vehicles extend `Vehicles` (box, damage, death, clean-up) and only write `move`; also hazards, bombs and enemy bullets. A new one implements `TargetGroup` ([`Targets.ts`](src/sim/run/Targets.ts)) and joins `traffic` in `Run`. Its `rank` says what it is (`vehicle`, `elite`, `boss`, or `missile` for bombs and shells that can be shot down). Read `status` when moving it (`slowFactor`, `stunnedMs`, `disarmedMs`); `Combat` counts those down and applies burning. Report deaths with `ctx.felled`. Smallest example: [`TestTargets`](tests/helpers/TestTargets.ts).
- **Bosses** are in [`run/bosses/`](src/sim/run/bosses/): each extends `BossFight`, a loop of acts with parts that can be hit, armour, and health bar sections. A fight that drags on speeds up and takes more damage, so none can stall. While one blows up `ctx.safe` keeps the player from harm.
- **Warnings:** whoever is about to strike calls `warnings.lane` or `slant` on every step; the view draws whatever is in the list. Nothing yellow can outlive its attacker. Tests check that every boss attack can be dodged by the slowest car.
- **Who gets hit:** [`Formation`](src/sim/run/Formation.ts) knows where the squad stands. `Soldiers.sweep` costs the soldiers actually standing in a strip of the road, which is why a big squad loses more in gaps.
- **New pattern:** a row in [`patterns.ts`](src/sim/content/patterns.ts) with a difficulty; `deckOf` puts it in every deck whose player has met what is in it.
- **Cars** are rows in [`cars.ts`](src/sim/content/cars.ts). A special rule is a small class in [`CarRules.ts`](src/sim/run/CarRules.ts); [`CarGauge`](src/view/sprint/CarGauge.ts) draws its state behind the car.
- **The Nomad has no soldiers:** `squad.count` is then the cells in its gun. Use `squad.soldiers` for whoever stands on the road (fires, blocks, falls) and `squad.count` for the number gates change.
- **Art:** drawn as SVG in code in [`art/`](art/) (materials, outline and shading helpers in [`style.mjs`](art/style.mjs)); each entry is `name: [width, height, svg]` with 0,0 in the middle, which is also the sprite's anchor. `npm run art` packs it into `public/assets/sprint/` and writes the typed frame names in [`frames.ts`](src/view/sprint/frames.ts); commit both. It warns when a drawing touches the edge of its box.
- **Sheets:** `run` (always loaded), `elites`, `overlord` and `menu` (icons `power_<PowerId>`, `boost_<BoostId>`, `ui_*`, `upgrade_*`, and `logo`). Call `loadSheet(this, 'menu')` in a scene's `preload` before using one, then `addArt(scene, frame, depth)`. Sprites are stored at 2×, so scale by `ART_SCALE`. `gatePanel*`, `gateLights`, `beams` and `rain` are drawn at half size; scale them by twice that.
- **Parts:** which sprite sits where on each car, raider vehicle and boss is in [`rigs.ts`](src/view/sprint/rigs.ts). [`CarView`](src/view/sprint/CarView.ts) draws any car from its rig and a `CarPose`, so a menu can show one without a run.
- **Road looks:** `day`, `dusk`, `night`, picked by `ModeConfig.look` or `?look=`. Props, shadow direction, dust and weather per look are in [`looks.ts`](src/view/sprint/looks.ts), palettes in [`art/road.mjs`](art/road.mjs). Only the chosen look is downloaded (`loadLook`).
- **Gallery:** `?gallery=1` shows every sprite at game size, put together from the rigs; arrows change the page, space the road look. Check new art there on all three.
- **Views of enemies:** [`VehicleViews`](src/view/sprint/VehicleViews.ts), [`HazardViews`](src/view/sprint/HazardViews.ts), [`BossViews`](src/view/sprint/BossViews.ts), [`ThreatViews`](src/view/sprint/ThreatViews.ts) (everything yellow, bombs, bullets); their moments are in [`EnemyFlashes`](src/view/sprint/EnemyFlashes.ts). `RunView` passes every sim event to a listener, which is where sound can hook in.
- **Few words:** [`Lessons`](src/view/sprint/Lessons.ts) shows a mode's `lessons` in the thumb zone until the player has done them.
- **Drawing:** [`RunView`](src/view/sprint/RunView.ts) reads state and plays events; [`Crowd`](src/view/sprint/Crowd.ts) draws both mobs. What a power keeps on the road is in [`PowerViews`](src/view/sprint/PowerViews.ts), its moments in [`PowerFlashes`](src/view/sprint/PowerFlashes.ts), which throttles anything that can happen many times a second. Shadows are separate sprites placed with `castShadow`. Numbers are a bitmap font made in [`digits.ts`](src/view/sprint/digits.ts).
- **Real seconds:** `RunScene.update` measures frame time itself. Phaser's `delta` is capped for 120 frames after a start or resume, which would slow the game on slow phones.
- **New power:** a row in `POWER_TIERS` and `POWERS`, then read `powers.tier(id)` where the number is used, or add an `ActivePower` class in [`run/powers/`](src/sim/run/powers/) and list it in [`PowerEffects`](src/sim/run/PowerEffects.ts). It also needs a `power_<id>` icon and a place in `STARTER_POWERS` or `UNLOCKED_POWERS`. Crates offer `RunOptions.unlocked` (all unless given).
- **Balance:** `npm run balance` after any number change; bots are in [`tools/balance/`](tools/balance/). `sensible` is flawless and only compares cars and powers; `average` and `newcomer` have a reaction delay, a slower thumb, aim error and lapses, and stand for people.

---

## Implemented now (browser v0.02)

- **Stack:** Vite 6, TypeScript 5.6, Phaser 4.3.0 (pinned), Vitest 5.  
- **Flow:** **`BootScene`** (`'Boot'`) preloads shared textures (e.g. soldier PNG) then starts **`TitleScene`** → `GameScene` or **`StoreScene`** (scene keys `'Boot'`, `'Title'`, `'Game'`, `'Store'`).  
- **Title / start menu (`TitleScene`):** game title; **character** and **weapon** carousel rows (`ALL_CHARACTER_IDS` / `ALL_WEAPON_IDS`, pointer + large arrow hit areas); word-wrapped **how to play** copy scoped to what the build actually does; **Start Game** (pointer + Enter/Space). Passes `characterId` / `weaponId` into `GameScene` via `scene.start('Game', data)` → `GameScene.init`. **Agents:** when you add player-facing mechanics (controls, gates, chests, meta, etc.), refresh the instructions block and selectors so the menu stays accurate.  
- **Game:** full-height perspective road (no sky); shoulder fill outside road; lane divider lines; **Soldier** uses [`public/assets/sprites/player/hero_soldier.png`](public/assets/sprites/player/hero_soldier.png) (idle) and [`public/assets/sprites/player/hero_soldier_walk.png`](public/assets/sprites/player/hero_soldier_walk.png), alternating on a short timer while moving; fixed on-screen size via `PLAYER_DISPLAY_WIDTH` / `PLAYER_DISPLAY_HEIGHT`; **Ranger** remains a vector triangle. Input as before. **5-minute run progression:** HUD timer is the **run clock** — it advances only while actively playing (not during pause, power draft, death, or win), and every gameplay timer reads it. The run **auto-pauses** when the tab is hidden, the window loses focus or the phone rotates. Pause offers Resume and Back to menu. At **1:00–5:00** on that timer, a **boss** for that minute is **queued** and spawns when no other boss is alive (`boss_wave_1` … `boss_wave_5`). **Trash enemy spawns pause** while any boss lives; **gates and chests keep spawning**. After each boss **except the fifth**, if any power is below max level, the same **3-choice draft** as chests opens (paused); defeating the **fifth boss** shows **You won** → Back to menu. **HP ≤ 0** shows **You died** → Back to menu (returns loadout via `scene.start('Title', data)`), or a revive offer first if one was bought.  
- **Characters:** data-driven **`CharacterDefinition`** / `CharacterId` ([`src/game/characters/`](src/game/characters/)); default **`starter`** — `maxHealth`, `moveSpeed`, flat **`defense`** (armor), **`critChance`** (0–1). No character damage multiplier.
- **Combat helpers:** [`src/game/combat/damage.ts`](src/game/combat/damage.ts) — **`applyFlatArmor`** (`max(1, floor(raw - armor))` on touch hits); **`rollProjectileDamage`** (crit roll at spawn using character crit chance × weapon **`critMultiplier`**).
- **Enemies:** **`EnemyDefinition`** / `EnemyId` — **health**, **speed**, **defense**, **attack**; optional **`tags`** (`boss`, `jumper`) and **`bossMinuteIndex`** (1–5) for bosses. Touch and bullets use `applyFlatArmor` as before. **Trash waves** after each boss kill: orange walkers → red runners → purple bruisers → orange jumpers → **lime sidewinders** (lateral sine weave while descending; stats/colors in [`definitions.ts`](src/game/enemies/definitions.ts)). **Trash spawn rate** uses per-wave **`getTrashSpawnFrequencyMult`** (bruiser tier slower than a naive linear ramp; later waves faster — see `TRASH_SPAWN_FREQ_MULT_BY_WAVE` in definitions). **Jumpers** sidestep on **bullet** hits only (cooldown), with **`lateralT` resynced** after each hop. **No off-screen despawn** — grunts and bosses stay until killed. Spawn on-road; **lateralT** path then **chase** in bottom 10%; aim-assist in bottom 15%.
- **Weapons:** data-driven **`WeaponDefinition`** — includes **`projectileDamage`**, **`critMultiplier`**, cadence, projectile skin; registry in [`src/game/weapons/definitions.ts`](src/game/weapons/definitions.ts). Default **`assault_rifle`**. Runtime: [`WeaponRuntime`](src/game/weapons/runtime.ts) (includes run-level **`fireRateMultiplier`** from gates) + [`ProjectileManager`](src/game/weapons/projectiles.ts).  
- **Gates:** data-driven **`GateDefinition`** / `GateId` in [`src/game/gates/`](src/game/gates/); registry + `ALL_GATE_IDS` in [`definitions.ts`](src/game/gates/definitions.ts). Each gate has **`descendSpeed`**, discriminated **`effect`**, and procedural icon via [`GateVisual.ts`](src/game/gates/GateVisual.ts) (`HealGateVisual`, `FireRateGateVisual`). [`GateManager`](src/game/gates/GateManager.ts) spawns one gate at a time in a **random lane**; next spawn delay ~ **N(10s, 5s)**, **≥ 250 ms** ([`sampleNormalPositive`](src/game/random.ts)). Despawn past bottom (same margin idea as enemies). **Generous** axis-aligned hitbox vs player; one apply per gate. v1 effects: **+20% max-HP heal** (caps at max), **+5% fire rate** (multiplicative stacks on `WeaponRuntime`).  
- **Meta / Store:** persistent **`MetaState`** in [`src/game/meta/save.ts`](src/game/meta/save.ts) (`localStorage`). Currency **Souls** (HUD + bank on title); kills grant Souls × **`getSoulIncomeMult`**, collected by [`RunEarnings`](src/game/run/RunEarnings.ts) and saved at run end, on quitting, and when the page is hidden (never per kill). **[`StoreScene`](src/scenes/StoreScene.ts):** per-stat **◀ / ▶** rows with slot squares — spend Souls to raise a level (`tryIncrement*` in [`purchases.ts`](src/game/meta/purchases.ts)), **refund on lower** (`tryDecrement*`). Effective run stats: **`getEffectiveCharacter`** / **`getEffectiveWeapon`** and globals in [`effective.ts`](src/game/meta/effective.ts). Level caps: **`META_CAP`** in [`caps.ts`](src/game/meta/caps.ts).
- **Chests & powers:** [`ChestManager`](src/game/chests/ChestManager.ts) — lane-descending destructible chests (**100 HP**, bullets only); spawn delay ~ **N(20s, 5s)** (same helper). Breaking a chest opens a **paused** draft in [`DraftOverlay`](src/game/ui/DraftOverlay.ts): **3 random distinct** powers below max level (each power levels **1–5**). **`PowerRuntime`** ([`src/game/powers/PowerRuntime.ts`](src/game/powers/PowerRuntime.ts)) — rerolls (**3** at run start), implements **Damage shield**, **Damage aura**, **Fire wall**, **Martyrdom** (mines on kills — **never procs on boss kills**; payload **`isBoss`** on [`EnemyKilledPayload`](src/game/enemies/EnemyManager.ts)), **Kamahaha wave** (8s cycle: glow then beam while movement/gun locked), **Lightning** (timed strikes + chain), **Time stone** (pulses slow on visible enemies), **Soul feast** (heal on non-boss kills), **Thorns** (power damage when touch costs HP). Powers use **`applyFlatArmor`** vs enemies. **`EnemyManager`** emits **`enemy-killed`** ([`ENEMY_KILLED_EVENT`](src/game/enemies/EnemyManager.ts)) for bullet and power kills; **`boss-defeated`** ([`BOSS_DEFEATED_EVENT`](src/game/enemies/EnemyManager.ts)) when a boss dies (progression + draft / win). Top-left HUD lists owned powers. With every power maxed, a chest / boss pays `MAXED_DRAFT_SOULS` with a notice instead of a draft.

---

## Commands

From repo root (Windows PowerShell often needs `;` instead of `&&` between commands):

| Command        | Purpose                          |
|----------------|----------------------------------|
| `npm install`  | Dependencies                     |
| `npm run dev`  | Vite dev server                  |
| `npm run build`| `tsc --noEmit` + production build|
| `npm run preview` | Serve `dist/`                 |
| `npm test`     | Vitest unit tests (`tests/`), no browser |
| `npm run art` | Redraws `public/assets/sprint/` from `art/`; only needed after changing a drawing |
| `npm run balance` | Bots play all modes and print win rates per stage and car, boss times, endless lengths and what each power adds (about 50 s on four cores). `-- 5` plays five times as many; `-- 1 campaign`, `cars`, `endless`, `bots` or `powers` prints only sections with that word in the title |
| `npm run smoke`| Plays the built `dist/` in headless Chromium at phone size, including at high speed a whole sprint, the start of a stage, a boss fight and an endless elite (about 100 s); run `npm run build` first. Uses a **globally** installed Playwright (not a dependency; not run in CI) |

CI ([`ci.yml`](.github/workflows/ci.yml)) runs `npm ci`, tests and build on every push and pull request.

---

## Debug links

Read once from the URL by [`src/debug/debugParams.ts`](src/debug/debugParams.ts); invalid values are ignored. Example: `/?play=1&t=2:50&weapon=shotgun&powers=lightning:3,thorns&god=1&seed=7&debug=1`

| Parameter | Effect |
|-----------|--------|
| `play=1` / `play=sprint` / `play=stage` / `play=endless` | Skip the title and start a classic run / a sprint / a campaign stage / endless |
| `stage=7` | Which stage, 1–10 |
| `boss=hive` | Straight to `plow`, `fangs`, `hive` or `overlord`; with `play=stage&stage=9`, as strong as in the latest stage up to 9 that has it |
| `enemy=bomber` | One threat over and over: `rammer`, `hazards`, `shieldTruck`, `bomber`, `leaper`, `chainPair`, `drumTruck`, `weaver`, `slidingGates` |
| `car=nomad` | New modes: `rustbucket`, `skitter`, `mule`, `longhorn`, `nomad` |
| `slots=5` | New modes: power slots, 1–5 |
| `seed=7` | Seed for every run on this page (0–4294967295) |
| `t=170` or `t=2:50` | Start time, up to 5:00; bosses due before it count as beaten |
| `char=ranger`, `weapon=shotgun` | Loadout (`CharacterId`, `WeaponId`) |
| `powers=lightning:3,thorns` | Starting powers; level 1–5, default 1. New modes: `powers=tesla_coil:3,recruiter`, level 1–3, as many as there are slots |
| `squad=40` | New modes: starting soldiers or cells, 0–80, cut to the car's cap. Without it a late start gets the size the mode intends by then |
| `look=dusk` | New modes and gallery: road look `day`, `dusk` or `night` |
| `gallery=1` | Every sprite at game size instead of the game |
| `god=1` | Hits cost no health (soldiers still fall) |
| `debug=1` | FPS, object count and last seed overlay; also sets `window.__game` |

Runs using `t`, `stage`, `boss`, `enemy`, `car`, `slots`, `powers`, `squad` or `god`, never write to the save. In a sprint, `t=60` goes straight to the charge: `/?play=sprint&t=60&squad=45`.

---

## Repo layout (important paths)

| Path | Role |
|------|------|
| [`src/main.ts`](src/main.ts) | Phaser bootstrap, scale (`FIT` + `NO_CENTER`), scene list (`Boot` → `Title` → …) |
| [`src/sim/`](src/sim/) | The new core, Phaser-free: `run/`, `content/`, `modes/`, plus seeded `Rng`, `RunClock`, `FixedStep`. `tests/architecture.test.ts` rejects outside imports, browser globals and `Math.random` here |
| [`src/view/sprint/`](src/view/sprint/) | Everything a run of the new core draws: road, crowds, gates, HUD, cards, end screen |
| [`src/view/input/DragSteering.ts`](src/view/input/DragSteering.ts) | Relative drag and keys; gives the sim a target x |
| [`src/scenes/RunScene.ts`](src/scenes/RunScene.ts) | Wires input, sim and view for a run of any new mode; phases `playing`, `paused`, `draft`, `over` |
| [`tools/balance/`](tools/balance/) | Bots and report behind `npm run balance`; also used by the soak tests |
| [`src/view/layout.ts`](src/view/layout.ts) | `getLayout()`: logical width 720, height 1280–1600, safe-area insets in logical px |
| [`src/view/viewport.ts`](src/view/viewport.ts) | Keeps the layout in step with the page; `lockRunHeight` for runs, `restartOnLayoutChange` for menus, `LAYOUT_CHANGED_EVENT` |
| [`src/view/leaving.ts`](src/view/leaving.ts) | `whenPlayerLeaves`: tab hidden, blur, rotation, page closing |
| [`src/util/ObjectPool.ts`](src/util/ObjectPool.ts) | Generic pool; used by bullets and damage numbers |
| [`src/debug/`](src/debug/) | Debug links and overlay |
| [`src/game/run/`](src/game/run/) | One run without Phaser: `RunContext` (clock + rng), `PlayerState`, `RunProgression` (boss queue), `RunEarnings`; `createRunSystems` builds everything |
| [`src/game/ui/`](src/game/ui/) | `Hud`, pause / draft / end overlays, `UiLayer` helpers and `onTap` |
| [`src/game/input/PlayerInput.ts`](src/game/input/PlayerInput.ts) | Keyboard and pointer during a run |
| [`src/game/road.ts`](src/game/road.ts) | Static road drawing |
| [`tests/`](tests/) | Vitest; `helpers/fakePhaser.ts` lets legacy systems run in Node |
| [`src/scenes/BootScene.ts`](src/scenes/BootScene.ts) | First scene: preload shared images, then `Title` (or straight to `Game` with `?play=1`) |
| [`src/game/assets.ts`](src/game/assets.ts) | Texture keys + `public/` URLs for preload |
| [`src/game/constants.ts`](src/game/constants.ts) | `GAME_WIDTH`, `gameHeight()`; road geometry; `playerY()`, `PLAYER_HALF_WIDTH`, `PLAYER_DISPLAY_*`. Anything depending on height is a function, because height varies |
| [`src/scenes/TitleScene.ts`](src/scenes/TitleScene.ts) | Start menu (loadout carousels + instructions + Start Game) |
| [`src/scenes/StoreScene.ts`](src/scenes/StoreScene.ts) | Meta upgrade store (Souls, respec arrows + slot rows per stat) |
| [`src/game/characters/types.ts`](src/game/characters/types.ts) | `CharacterId`, `CharacterDefinition` |
| [`src/game/characters/definitions.ts`](src/game/characters/definitions.ts) | Character registry, `getCharacter`, `DEFAULT_CHARACTER_ID` |
| [`src/game/combat/damage.ts`](src/game/combat/damage.ts) | `applyFlatArmor`, `rollProjectileDamage` |
| [`src/game/enemies/definitions.ts`](src/game/enemies/definitions.ts) | Enemy registry, trash waves, bosses, `getTrashEnemyIdForWave`, `getBossDefinitionForMinute`, `DEFAULT_SPAWN_ENEMY_ID` |
| [`src/game/enemies/EnemyManager.ts`](src/game/enemies/EnemyManager.ts) | Spawn / move / scale / bullet hits; **no** off-screen despawn; trash spawn optional via `spawnEnemyId` + optional `trashSpawnFrequencyMult` on `EnemyUpdateOpts`; optional **lateral weave** on descent (`lateralWeaveHz` / `lateralWeaveAmplitudeT` on def); jumper evade on bullet hit; **`killEnemyAt`** emits **`ENEMY_KILLED_EVENT`** (+ `isBoss`) and **`BOSS_DEFEATED_EVENT`** for bosses |
| [`src/game/random.ts`](src/game/random.ts) | Scheduling helper on the run's `Rng` (`sampleNormalPositive`) for gates + chests |
| [`src/game/chests/ChestManager.ts`](src/game/chests/ChestManager.ts) | Chest spawn/movement; bullet damage; break callback |
| [`src/game/powers/`](src/game/powers/) | `PowerId`, level tables [`definitions.ts`](src/game/powers/definitions.ts), [`PowerRuntime`](src/game/powers/PowerRuntime.ts) |
| [`src/scenes/GameScene.ts`](src/scenes/GameScene.ts) | Thin wiring for a run: phase (`playing`, `paused`, `draft`, `revive`, `over`), update order, rewards, overlays |
| [`src/game/weapons/types.ts`](src/game/weapons/types.ts) | `WeaponId`, `WeaponDefinition` (`projectileDamage`, `critMultiplier`, …) |
| [`src/game/weapons/definitions.ts`](src/game/weapons/definitions.ts) | Weapon registry, `getWeapon`, `DEFAULT_WEAPON_ID` |
| [`src/game/weapons/runtime.ts`](src/game/weapons/runtime.ts) | Automatic fire + crit roll at spawn |
| [`src/game/weapons/projectiles.ts`](src/game/weapons/projectiles.ts) | Pooled velocity bullets; pierce bookkeeping in `registerHit` |
| [`public/assets/`](public/assets/) | Future sprites/UI; see [`public/assets/README.md`](public/assets/README.md) |
| [`index.html`](index.html) | Mount `#app`; page CSS centers the canvas (`grid` + `place-items`) and uses `100dvh` min-height so the game stays visually centered in the browser |
| [`STATS.md`](STATS.md) | Technical numeric summary: characters, enemies, weapons, powers (per level), gates, store/meta upgrades — **keep in sync** when tuning those systems |

Internal resolution is **720 × 1280–1600**: tall phones get more road, wider screens are letterboxed. Height is fixed when a run starts and re-measured in menus. The host page centers the canvas.

---

## Stat precedence (combat)

| Direction | Rule |
|-----------|------|
| **Outgoing bullet** | At spawn: `rollProjectileDamage(rng, weapon.projectileDamage, character.critChance, weapon.critMultiplier)`. Stored on projectile as `damage`. |
| **Incoming touch** | **Damage shield** (if owned and charged) absorbs the hit — no armor math. Else `applyFlatArmor(enemy.attack, character.defense)` → at least **1** damage. |
| **Bullet vs chest** | Subtracts projectile `damage` from chest HP (no armor). Chests resolve **before** enemies so pierce can continue. |
| **Bullet vs enemy** | `applyFlatArmor(projectileDamage, enemy.defense)` → at least **1** HP lost per qualifying hit. |
| **Movement** | `character.moveSpeed` (horizontal). |
| **Kill Souls (meta)** | On kill during a run: `floor(getKillRewardSouls(enemyId) × getSoulIncomeMult(meta))` (minimum **1**), added to `meta.souls` and persisted via `saveMeta`. |
| **Gate fire rate** | `WeaponRuntime` multiplies effective cadence by **`fireRateMultiplier`** (gates stack multiplicatively). Burst timings scale by the same multiplier. |

Run/meta buffs later should extend the same helpers rather than duplicating formulas.

---

## Conventions for contributors / agents

- **Time:** gameplay reads `run.clock.nowMs` (or accumulates `delta`), never `scene.time.now`, `delayedCall` or a tween callback. Cosmetic effects may use scene time.
- **Randomness:** gameplay rolls use the run's `Rng`. `Math.random` is for cosmetics and picking a seed only.
- **Layout:** positions come from `getLayout()` / `gameHeight()`; keep HUD and buttons inside `safe`. Never cache a height at module load.
- **Pools:** after `acquire()`, set every field you rely on; the object still carries its last life.
- **Buttons:** use `onTap`, not raw `pointerup`, so lifting a steering thumb can't press something that just appeared.
- **Removing while looping:** kills splice the enemy list, so damage by index goes highest first (`PowerRuntime.damageEnemies`).
- **Combat:** keep **`applyFlatArmor`** and **`rollProjectileDamage`** in [`src/game/combat/damage.ts`](src/game/combat/damage.ts); don’t duplicate formulas in scenes.  
- **Enemies:** new variant = extend `EnemyId` + `BY_ID` in `enemies/definitions.ts`. Tune **maxHealth**, **moveSpeed**, **defense**, **attack**, **`visual`**, optional **`tags`** / **`bossMinuteIndex`**, optional **`lateralWeaveHz`** + **`lateralWeaveAmplitudeT`** (serpentine descent; do not combine with `jumper` unless intentional). Boss palette: waves 1–4 bosses match trash colors with larger rects; boss 5 maroon/black. Trash spawn pacing vs wave tier: **`getTrashSpawnFrequencyMult`** / **`TRASH_SPAWN_FREQ_MULT_BY_WAVE`** in the same file (used by `GameScene` → `EnemyManager`).  
- **Characters:** extend `CharacterId` + `BY_ID` in `characters/definitions.ts`. Tune **maxHealth**, **moveSpeed**, **defense**, **critChance** there — not in `constants.ts`.  
- **Weapons:** add `WeaponId` + row in `weapons/definitions.ts`; extend `WeaponRuntime` for non-`automatic` `FireMode`. Tune **`projectileDamage`** and **`critMultiplier`** on the weapon; character supplies **crit chance** only for outgoing rolls. Gate fire-rate bonuses use **`applyFireRateBonusPercent`** — do not duplicate interval math in scenes.  
- **Gates:** add `GateId` + row in `gates/definitions.ts` (`descendSpeed`, `effect`, `labelText`); add `GateVisual` subclass + branch in `createGateVisual`; spawn weights = extend `ALL_GATE_IDS` or add a weight table later.
- **Chests:** tune spawn delays and HP in [`ChestManager`](src/game/chests/ChestManager.ts); keep bullet resolution ordered **chests before enemies** in `GameScene`.
- **Powers:** add `PowerId` + level rows in [`powers/definitions.ts`](src/game/powers/definitions.ts); extend [`PowerRuntime`](src/game/powers/PowerRuntime.ts) for new behaviors; hook kills via **`ENEMY_KILLED_EVENT`** (respect **`isBoss`** for Martyrdom-style effects). Enemy-only effects (e.g. Time stone slow) extend [`EnemyManager`](src/game/enemies/EnemyManager.ts) movement, not `WeaponRuntime`. **Cooldown / interval powers:** on first acquisition (0→1), [`incrementPower`](src/game/powers/PowerRuntime.ts) must prime the power so it fires once when the run resumes, then normal intervals apply — copy the `lightning` / `time_stone` / `kamahaha_wave` pattern for new timed powers.
- **Asset paths:** keep `public/assets/` structure stable; document new filenames in `public/assets/README.md` when adding categories.  
- **Title / start menu:** extend `CharacterId` / `WeaponId` registries and **`ALL_CHARACTER_IDS`** / **`ALL_WEAPON_IDS`** together; keep **[`TitleScene`](src/scenes/TitleScene.ts)** instructions honest when gameplay changes (same file as layout).  
- **Meta store:** extend caps in [`caps.ts`](src/game/meta/caps.ts); costs / `tryIncrement*` / `tryDecrement*` in [`purchases.ts`](src/game/meta/purchases.ts); per-level combat effects in [`effective.ts`](src/game/meta/effective.ts). Persisted field **`soulIncomePurchases`** (legacy saves may still carry `dollarIncomePurchases` until re-saved).  
- **STATS:** when you change base stats, enemies, power level tables, gate effects, or store/meta formulas, update **[`STATS.md`](STATS.md)** in the same change (or immediately after) so design and implementation stay aligned.
- After adding features or changing architecture, **edit this file** so the next chat starts aligned.

---

## Near-term backlog (not authoritative — confirm with `gun_and_run_game_summary.md`)

- Forward scroll (world moves); richer waves/spawn tables; loot/currency on kill.  
- Optional: code-split Phaser (build warning).

---

## Maintenance checklist (when to update AGENTS.md)

- [ ] New npm scripts or major dependency bumps  
- [ ] New scenes, persistent state, asset pipeline, or **start-menu copy / selectors** when features ship  
- [ ] Change to resolution, scale mode, or input scheme  
- [ ] Any milestone that redefines “what exists today” vs design doc  
- [ ] **STATS.md** — sync when characters, enemies, weapons, powers, gates, or store/meta numbers change (see conventions above)
