# STATS.md — numeric reference

Technical summary of **player-facing numbers** as implemented in code. When these drift from gameplay, fix the source files (listed per section), not this document alone.

**Sources:** [`src/game/characters/definitions.ts`](src/game/characters/definitions.ts), [`src/game/enemies/definitions.ts`](src/game/enemies/definitions.ts), [`src/game/enemies/EnemyManager.ts`](src/game/enemies/EnemyManager.ts), [`src/game/weapons/definitions.ts`](src/game/weapons/definitions.ts), [`src/game/powers/definitions.ts`](src/game/powers/definitions.ts), [`src/game/gates/definitions.ts`](src/game/gates/definitions.ts), [`src/game/meta/caps.ts`](src/game/meta/caps.ts), [`src/game/meta/effective.ts`](src/game/meta/effective.ts), [`src/game/meta/purchases.ts`](src/game/meta/purchases.ts), [`src/game/meta/rewards.ts`](src/game/meta/rewards.ts), [`src/game/meta/save.ts`](src/game/meta/save.ts).

---

## Player characters

Base stats come from `CharacterDefinition`. In a run, the scene uses **`getEffectiveCharacter`** — meta store purchases add on top (see [Store](#store-meta-upgrades)).

| ID | Display name | maxHealth | moveSpeed (px/s) | defense (flat armor) | critChance (0–1) |
|----|----------------|-----------|------------------|----------------------|------------------|
| `starter` | Soldier | 100 | 420 | 10 | 0.05 |
| `ranger` | Ranger | 90 | 500 | 7 | 0.10 |

**Combat notes:** No character damage multiplier. Outgoing crit uses character `critChance` (plus run-time gate bonus, clamped 0–1) × weapon `critMultiplier`. Incoming touch uses `applyFlatArmor` vs `defense` unless shield absorbs.

---

## Enemy types

Data from `EnemyDefinition` ([`enemies/types.ts`](src/game/enemies/types.ts)). **No stat levels** — each id is a single row. **Touch damage to player:** `attack` after `applyFlatArmor` vs character defense (unless shield). **Incoming bullets / powers:** `applyFlatArmor` vs `defense`.

**Trash wave order** (post-boss wave index 1-based maps to `getTrashEnemyIdForWave`): 1 Walker → 2 Runner → 3 Bruiser → 4 Walker (jumper) → 5 Sidewinder (then stays on Sidewinder for higher indices).

**Trash spawn pacing** ([`EnemyManager.ts`](src/game/enemies/EnemyManager.ts), mult from [`getTrashSpawnFrequencyMult`](src/game/enemies/definitions.ts)): between-spawn delay is `Uniform(0.72, 1.35) s / mult`. **`mult` is per-wave** (see `TRASH_SPAWN_FREQ_MULT_BY_WAVE` in definitions): wave 3 (bruiser) is **slower** than a linear ramp would be; waves **4–5** (jumper / sidewinder) are **faster**, so pressure rises every wave in the design table below.

**Kill Souls** ([`rewards.ts`](src/game/meta/rewards.ts)): trash tiers pay **1–5** Souls by position in that wave list (Walker 1 … Sidewinder 5); bosses pay **`10 × bossMinuteIndex`**. A chest or boss that would open a draft while every power is maxed pays **`MAXED_DRAFT_SOULS` = 25** instead. All amounts × `getSoulIncomeMult`, floored, at least 1.

**Road length:** logical height is **1280–1600** by device shape, so on tall phones enemies, gates and chests travel up to 25% further at the same px/s before reaching the hero.

| ID | Role | maxHealth | moveSpeed (px/s) | defense | attack | tags | bossMinute | lateral weave |
|----|------|-----------|------------------|---------|--------|------|------------|----------------|
| `walker_basic` | Wave 1 grunt | 67 | 195 | 0 | 22 | — | — | — |
| `runner_swarm` | Wave 2 grunt | 62 | 265 | 0 | 18 | — | — | — |
| `bruiser` | Wave 3 grunt | 193 | 115 | 2 | 30 | — | — | — |
| `walker_jumper` | Wave 4 grunt | 82 | 195 | 0 | 22 | `jumper` | — | — |
| `sidewinder` | Wave 5+ grunt | 90 | 200 | 0 | 24 | — | — | 0.5 Hz, amp **0.28** (half-road units) |
| `boss_wave_1` | Minute 1 boss | 580 | 175 | 0 | 38 | `boss` | 1 | — |
| `boss_wave_2` | Minute 2 boss | 480 | 220 | 0 | 34 | `boss` | 2 | — |
| `boss_wave_3` | Minute 3 boss | 980 | 95 | 3 | 42 | `boss` | 3 | — |
| `boss_wave_4` | Minute 4 boss | 720 | 185 | 0 | 36 | `boss`, `jumper` | 4 | — |
| `boss_wave_5` | Minute 5 / final | 1400 | 265 | 4 | 48 | `boss`, `jumper` | 5 | — |

**Behavior flags (not extra numbers):** `jumper` — sidesteps on bullet hits (cooldown); `boss` — pauses trash spawns while alive, uses boss damage mult from meta, excluded from some power procs. **Visual** columns (`visual.width` / `height` / colors) are presentation-only — see definitions file.

### Trash pressure vs baseline gun (design reference)

Rough **steady-state** comparison for **no store**, **Soldier** (`critChance` 0.05), **Assault Rifle** (6.2 rps, damage 14, `critMultiplier` 2): expected HP removed per bullet vs each trash type uses `applyFlatArmor` after a crit/non-crit roll (same as gameplay). **Gun HP/s** = `6.2 × E[HP loss per hit]`. **Spawn HP/s** = `(mult / meanSpawnSec) × maxHealth` with `meanSpawnSec = 1.035` (midpoint of 0.72–1.35 s). **Ratio (gun)** = spawn HP/s ÷ gun HP/s. Trash **maxHealth** and per-wave **`mult`** are tuned together so **Spawn ÷ (gun + est. power)** rises **every wave**, with **wave 3 (bruiser) pinned near 1.0** in that combined column; **ratio (gun)** also trends upward across waves with these rows.

**Is ~1.7–1.9 enough once powers scale?** In isolation the gun ratio is meant to force **powers, pierce, aim, and boss loot** into the solution. The **Est. power HP/s** column uses the synthetic build below (only aura + firewall + lightning); real runs add **Kamahaha**, **Martyrdom**, **Thorns**, **gates**, and **meta** on top, so live clearing power is usually higher. **Spawn ÷ (gun + est. power)** shows the same spawn sink vs a **combined** sustained baseline — values **below ~1** mean this toy model says sustained damage keeps up on average (still ignores burst, positioning, and missed shots).

**Est. power HP/s (method):** From [`powers/definitions.ts`](src/game/powers/definitions.ts) only **`damage_aura`**, **`fire_wall`**, and **`lightning`**. Each tick/strike uses `applyFlatArmor(powerDamage, trash defense)` like [`PowerRuntime`](src/game/powers/PowerRuntime.ts). **Synthetic draft path** (illustrative, not every seed): wave 1 **no** offensive picks; wave 2 **aura L1**; wave 3 **aura L1 + firewall L1**; wave 4 **aura L2 + firewall L1 + lightning L1**; wave 5 **aura L3 + firewall L2 + lightning L2**. **Crowd factors** (enemies assumed hit each aura tick / firewall tick): wave 2 **1.3**, wave 3 **1.8** aura / **2.0** firewall, wave 4 **2.2** / **2.5**, wave 5 **2.6** / **3.0**. Lightning: sustained `(1 + chainExtraTargets) × dealtPerHop / strikeIntervalMs × 1000` with all hops landing on trash. *Omitted from the estimate:* Kamahaha beam, Martyrdom mines, Thorns, shield, Time stone (indirect), soul feast.

| Wave | Trash type | `mult` | Spawn HP/s | Gun HP/s | Est. power HP/s | Ratio (gun) | Spawn ÷ (gun + est. power) |
|------|------------|--------|--------------|----------|-----------------|-------------|----------------------------|
| 1 | Walker | 1.00 | 64.7 | 91.1 | 0.0 | 0.71 | 0.71 |
| 2 | Runner | 1.58 | 94.7 | 91.1 | 20.2 | 1.04 | 0.85 |
| 3 | Bruiser | 0.72 | 134.3 | 78.7 | 50.7 | 1.71 | 1.04 |
| 4 | Walker (jumper) | 2.50 | 198.1 | 91.1 | 86.0 | 2.17 | 1.12 |
| 5 | Sidewinder | 3.30 | 287.0 | 91.1 | 133.0 | 3.15 | 1.28 |

---

## Weapons

Base rows from `WeaponDefinition`. **Pellets:** damage is split across pellets before the per-pellet crit roll (`rollProjectileDamage` path). **Pierce:** enemies damaged per projectile before despawn (minimum 1).

### `assault_rifle` — Assault Rifle

Balanced automatic rifle.

| Stat | Value |
|------|--------|
| fireMode | `automatic` |
| roundsPerSecond | 6.2 |
| projectileSpeed | 980 |
| projectileDamage (per pellet) | 14 |
| critMultiplier | 2 |
| maxRangePx | 2800 |
| pelletsPerShot | 1 |
| spreadHalfAngleRad | 0 |
| pierceCount | 1 |

### `shotgun` — Shotgun

High burst, short range, cone spread.

| Stat | Value |
|------|--------|
| fireMode | `automatic` |
| roundsPerSecond | 2.08 |
| projectileSpeed | 920 |
| projectileDamage (per pellet) | 42 |
| critMultiplier | 1.85 |
| maxRangePx | 650 |
| pelletsPerShot | 6 |
| spreadHalfAngleRad | 0.38 |
| pierceCount | 1 |

### `burst_smg` — Burst SMG

Burst fire with higher base pierce.

| Stat | Value |
|------|--------|
| fireMode | `burst` |
| roundsPerSecond | 3.13 (used for DPS helpers; burst cadence uses timings below) |
| projectileSpeed | 1050 |
| projectileDamage (per pellet) | 15 |
| critMultiplier | 2 |
| maxRangePx | 2400 |
| pelletsPerShot | 1 |
| spreadHalfAngleRad | 0 |
| pierceCount | 2 |
| burstSize | 4 |
| burstBetweenShotsMs | 74 |
| burstCooldownMs | 485 |

**Meta fire-rate purchases on burst:** `getEffectiveWeapon` does **not** scale `roundsPerSecond`; it scales **`burstBetweenShotsMs`** and **`burstCooldownMs`** by a tempo multiplier (derived from +3% per purchase), with floors 18 ms / 120 ms.

**Automatic/semi meta fire-rate:** effective `roundsPerSecond` × `(1 + 0.03 × fireRatePurchases)`.

---

## Powers

All powers level **1–5**. Stats are the rows in `getPowerStatsAtLevel` (`powers/definitions.ts`). Below: **L1 → L5** as comma-separated progression; fields that are constant across levels are noted once.

### `damage_shield` — Damage shield

Absorbs hits; charges recharge one at a time.

| Field | L1 | L2 | L3 | L4 | L5 |
|-------|----|----|----|----|-----|
| maxCharges | 1 | 1 | 2 | 2 | 3 |
| rechargeMs | 30000 | 24000 | 24000 | 18000 | 15000 |

### `damage_aura` — Damage aura

Ellipse aura around player; power damage per tick vs enemy armor.

| Field | L1 | L2 | L3 | L4 | L5 |
|-------|----|----|----|----|-----|
| tickIntervalMs | 900 | 850 | 800 | 720 | 600 |
| damagePerTick | 14 | 16 | 18 | 21 | 26 |
| radiusPx | 72 | 80 | 90 | 102 | 118 |
| verticalRadiusPx | 88 | 102 | 118 | 136 | 162 |

### `fire_wall` — Fire wall

Damage band from chase line toward horizon (`extendAboveChasePx` moves the top edge up); tick-based power damage.

| Field | L1 | L2 | L3 | L4 | L5 |
|-------|----|----|----|----|-----|
| tickIntervalMs | 750 | 700 | 650 | 580 | 500 |
| damagePerTick | 12 | 14 | 17 | 21 | 26 |
| extendAboveChasePx | 0 | 48 | 96 | 144 | 198 |

### `martyrdom` — Martyrdom

Chance on kill to spawn a mine (not on boss kills). Power damage in blast.

| Field | L1 | L2 | L3 | L4 | L5 |
|-------|----|----|----|----|-----|
| procChance | 0.08 | 0.10 | 0.12 | 0.16 | 0.20 |
| mineDamage | 25 | 30 | 38 | 46 | 55 |
| blastRadiusPx | 70 | 78 | 86 | 98 | 110 |
| fuseMs | 2000 | 2100 | 2200 | 2350 | 2500 |

### `kamahaha_wave` — Kamahaha wave

8 s cycle: 2 s windup, 1 s beam (player locked); then wait until next cycle start.

| Field | All levels |
|-------|------------|
| cycleMs | 8000 |
| windupMs | 2000 |
| beamMs | 1000 |
| beamTickIntervalMs | 500 |

| Field | L1 | L2 | L3 | L4 | L5 |
|-------|----|----|----|----|-----|
| beamHalfWidthPx | 22 | 34 | 48 | 64 | 88 |
| damagePerTick | 58 | 76 | 94 | 118 | 145 |

### `lightning` — Lightning

Timed strike on a random enemy; chains to extra targets.

| Field | L1 | L2 | L3 | L4 | L5 |
|-------|----|----|----|----|-----|
| strikeIntervalMs | 5200 | 4400 | 3600 | 3000 | 2400 |
| damagePerHop | 24 | 32 | 42 | 54 | 70 |
| chainExtraTargets | 0 | 1 | 2 | 3 | 4 |

### `time_stone` — Time stone

Pulse applies slow to on-screen enemies. `slowMoveMult` = **0.42** at all levels.

| Field | L1 | L2 | L3 | L4 | L5 |
|-------|----|----|----|----|-----|
| pulseIntervalMs | 14000 | 11800 | 9800 | 8200 | 6800 |
| slowDurationMs | 2600 | 3200 | 3800 | 4400 | 5200 |

### `soul_feast` — Soul feast

Heal on kill; `bossHealPercentOfMax` = **0** at all levels (non-boss only).

| Field | L1 | L2 | L3 | L4 | L5 |
|-------|----|----|----|----|-----|
| healPercentOfMax | 0.014 | 0.020 | 0.026 | 0.032 | 0.038 |

(Values are fraction of max HP, e.g. 0.014 = 1.4%.)

### `thorns` — Thorns

Retaliates with power damage when touch actually reduces player HP.

| Field | L1 | L2 | L3 | L4 | L5 |
|-------|----|----|----|----|-----|
| retaliateDamage | 20 | 28 | 38 | 50 | 64 |

---

## Gates

Each gate: **`descendSpeed`** (px/s downward), **`labelText`**, and **`effect`**. One pickup per gate. Run-time stacking: **heal %** and **weapon fire-rate %** from gates are multiplied by **`getGatePotencyMult(meta)`** = `1 + 0.04 ×` capped gate potency purchases (see Store). Other gate effects use the raw definition values (not potency-scaled in `GameScene`).

| ID | descendSpeed | Effect (kind + payload) |
|----|----------------|-------------------------|
| `heal_max_20` | 340 | `heal_max_percent` **20** — heal `floor(maxHp × percent/100 × gatePotencyMult)`; caps at current max HP |
| `fire_rate_5` | 300 | `weapon_fire_rate_percent` **5** — `WeaponRuntime.applyFireRateBonusPercent(5 × gatePotencyMult)` (multiplicative stacks) |
| `weapon_damage_5` | 310 | `weapon_damage_percent` **5** — `applyDamageBonusPercent(5)` (multiplicative stacks; **not** scaled by gate potency) |
| `weapon_crit_flat_half` | 305 | `weapon_crit_multiplier_flat` **0.5** — adds to effective crit multiplier |
| `armor_percent_5` | 295 | `armor_percent` **5** — multiplies defense armor factor; if base defense is 0, adds flat armor derived from max HP |
| `speed_percent_5` | 315 | `move_speed_percent` **5** — multiplies run move speed multiplier |
| `crit_chance_percent_2` | 300 | `crit_chance_percent_points` **2** — +0.02 additive crit chance (then clamped 0–1 with character crit) |
| `hp_regen_timed` | 288 | `hp_regen_timed` **durationMs 10000**, **percentMaxHpPerSecond 3** — regen for duration |

---

## Store (meta upgrades)

Currency: **Souls** in `MetaState.souls` (kill rewards × `getSoulIncomeMult`, see [`src/game/meta/rewards.ts`](src/game/meta/rewards.ts)). **Cost** to raise a track from level `L → L+1`: **`floor(base × 1.48^L)`** (`UPGRADE_COST_GROWTH`, bases in [`purchases.ts`](src/game/meta/purchases.ts)). **Respec:** lowering a level refunds the Souls spent for that level (same formula at index `L−1`). **UI:** [`StoreScene`](src/scenes/StoreScene.ts) — ◀ / ▶ per row, filled slot squares up to each track’s cap.

Allocations are **per character**, **per weapon**, or **global**. Effective run stats use **`getEffectiveCharacter`** / **`getEffectiveWeapon`** plus global helpers (`getBossOutgoingDamageMult`, `getInitialPowerRerolls`, `getRevivesPerRun`, gate potency, chest delay mult, soul income mult). Level caps are centralized in [`caps.ts`](src/game/meta/caps.ts) (`META_CAP`).

### Character (per `CharacterId`)

| Track | Base cost constant | Per level | Cap |
|-------|-------------------|-----------|-----|
| maxHealthPurchases | 12 | **+6** max HP | **10** |
| moveSpeedPurchases | 14 | **+6** move speed | **10** |
| defensePurchases | 18 | **+1** defense | **10** |
| critChancePurchases | 25 | **+0.02** crit chance | **10**; total crit chance clamped to **≤ 0.5** |

### Weapon (per `WeaponId`)

| Track | Base cost constant | Per level | Cap |
|-------|-------------------|-----------|-----|
| damagePurchases | 20 | **+1** `projectileDamage` | **10** |
| fireRatePurchases | 22 | **+4.5%** fire tempo (automatic: multiply RoF; burst: shorten burst/cooldown ms) | **10** |
| critMultPurchases | 24 | **+0.06** `critMultiplier` | **10** |
| piercePurchases | 45 | **+1** pierce | **2** |

### Global

| Track | Base cost constant | Per level | Cap |
|-------|-------------------|-----------|-----|
| rerollPurchases | 30 | **+1** power reroll at run start (adds to base 3) | **5** |
| revivePurchases | 55 | **+1** revive per run | **2** |
| bossDamagePurchases | 35 | outgoing bullet + power damage vs bosses **×1.057** per level (compounds) | **10** |
| gatePotencyPurchases | 28 | gate potency mult **+0.07** (`1 + 0.07 × n`); affects **max-HP heal %** and **weapon fire-rate %** gates only | **10** |
| soulIncomePurchases | 40 | kill Soul reward mult **+0.05** (`1 + 0.05 × n`) | **10** |
| chestCadencePurchases | 26 | chest spawn delay mult **−0.048** (`max(0.52, 1 - 0.048 × n)`) | **10** |

Persisted meta: [`save.ts`](src/game/meta/save.ts) — schema **v2**; migrates legacy **`dollars` → `souls`** and **`dollarIncomePurchases` → `soulIncomePurchases`** on load.

---

## Sprint (v0.1 core)

**Sources:** [`src/sim/content/`](src/sim/content/), [`src/sim/modes/sprint.ts`](src/sim/modes/sprint.ts). Curves are straight lines between the points given. Check changes with `npm run balance`.

### Squad

| What | Value |
|------|-------|
| Soldiers | Start 10, cap 60 (Mule 80) |
| Squad fire | 2.175 damage/s per soldier (40 ≈ the Rustbucket), 6 volleys/s in 3 streams, 5 from 25 soldiers |
| Overdrive | Fire rate ×1.6 for 0.13 s per soldier over the cap, up to 6 s |
| Road speed | 235 units/s; 420 in the charge. Sight 1040, gun range 940 |

### Cars

| Car | Health | Steering | Gun | Damage/s | Special rule |
|-----|--------|----------|-----|----------|--------------|
| Rustbucket | 100 | 1500 | 2 × 5.44, 8/s | 87 | +2 on add gates |
| Skitter | 90 | 2100 | 7 pellets × 7.4 in a cone of ±0.24 rad, 2.6/s, range 620, 35% damage at full range, 20% crits ×2 | 135 (162 with crits) if all hit up close | Close calls: something passes within 95 of the squad, or dies within 330: +14% damage each, up to 5. Any hit takes them all |
| Mule | 150 | 640, wide | 2 rockets × 27, blast radius 95, 1.35/s | 73, up to ×2 on big packs | Cap +20; runs over packs of 10 or fewer; raiders hurt it 20% less |
| Longhorn | 110 | 1200 | 6.4, 20/s spun up | 38 → 128 | 30% fire rate until spun up: 2.2 s in place, lost in 0.42 s of leaving. Within 62 of a spot that follows the car at 70/s counts as in place |
| Nomad | 130 | 1800 | 42, 1.5/s, pierces everything | 63 → 184 at 60 cells | Gates give cells: +3.2% gun damage each. Raiders knock out 0.5 cells each and do 20% of the usual damage. Each cell over the cap repairs 0.7 |

### Enemies and crates

| What | Value |
|------|-------|
| Raider | 22 health (campaign and endless: 22 → 58 over 4:00); runs 45/s faster than the road, chases sideways at 130/s within 600 |
| Clash | One for one over 0.5 s (at least 14 trades/s); an unblocked raider costs the car 3 health |
| Pack size | 10 at 0:00, 20 at 0:16, 30 at 0:24, 36 at 0:35, 30 at 0:39, 34 at 0:48, 60 at 0:51, 40 at 0:55; × pattern size (0.45–1.4) × ±10% × lean 0.5–1.45 (square root of squad / intended squad) |
| Blasts | Hit a pack for up to twice their damage, at 40 raiders or more |
| Rammer | 230 → 420 health, 1.5 s warning, crushes 8 soldiers, 25 car damage if the car is in the lane; destroying it repairs 20 |
| Crate | 300 / 400 / 500 health; unbroken it costs 5 soldiers, or 15 car health with none left |

### Gates

| What | Value |
|------|-------|
| Add | 3 → 8 over 50 s, × budget 0.6–1.6 ((intended / actual squad)^0.75) × ±15%; the lesser add is 30% of it |
| Subtract | 4 → 12, ±20% |
| Charging | 40 → 80 damage per point; adds rise by up to 3, subtracts up to the same number positive |
| ×2 | At most one before the last, and only for squads up to 28; otherwise a larger add |
| ÷2 | Rounds up |
| Intended squad | 10 at 0:00, 18 at 0:12, 32 at 0:30, 40 at 0:50 |

### Powers (levels 1 / 2 / 3; the sprint starts them at 2 with 3 slots, longer modes at 1 with 5)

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

### Raider vehicles, hazards and variants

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

### Bosses

Fights speed up (3% a second, up to 2×) and take 7% more damage a second after 28 s (The Overlord: 62 s). Beating one repairs half the car and offers a power; the next gate arrives about 7 s later.

| Boss | Attacks | Weak point |
|------|---------|------------|
| The Plow | Wrecks down two of three lanes, 1.3 s warning, up to 8 soldiers and 18 car each; twice below half health | Engine open for 3.5 s after each push; otherwise 30% damage |
| Twin Fangs | 10 bullets down your lane, 1.05 s warning; both cars every third turn. The survivor is 30% faster and charges: 9 soldiers, 22 car | None; two separate cars |
| The Hive | A pack of 42% size from each door in turn. Without doors it slams half the road, 1.3 s warning: 12 soldiers, 24 car | Doors 19% of its health each, 45% damage while closed; hull 20% until all are gone |
| The Overlord | Turrets (30% of its health): bullets along marked lines. Bomb rack (32%): salvos on two of three lanes, then mines. Cab (38%): slams like The Hive, 12 soldiers, 26 car | Rack and engine 35% damage while closed |

### Campaign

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

### Endless

Start 8. An elite every 60 s of road: Plow 2000, Fangs 1500, Hive 1300, Overlord 3000 health, × 1.42 per elite met, tempo +5% each up to 1.7. From 0:30 all health rises 24% a minute and blows cost 18% more a minute, compounding. The score is metres (20 road units each).

### Scrap

0.1 a raider, 3 a vehicle, 4 a crate, 15 a boss, 6 a minute, 3 a barricade line; winning stage n adds 40 + 12 × (n − 1). Losing keeps everything but the win.

### Charge and score

15 lines, 250 units apart, costing 3, 5, 7 … 31 soldiers. 30 damage takes one off a line, down to half its cost. Without soldiers the car pays 12 health per point.

Score = 10 per second (up to 1:00) + 5 per raider + 100 per vehicle + 100 per crate + 300 per line, counting the paid share of the line that held.
