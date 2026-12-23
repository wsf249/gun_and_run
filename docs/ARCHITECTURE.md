# Architecture for v0.1

Rules every phase follows. What to build is in [`V0_1_PLAN.md`](V0_1_PLAN.md).

## The one big idea: rules separate from drawing

```
input  ->  sim (plain TypeScript, no Phaser)  ->  state + events  ->  view (Phaser)
```

- `src/sim/` holds all rules: squad, gates, packs, crates, powers, damage, run patterns, scoring. It never imports Phaser, touches the DOM, or calls `Math.random`, `Date` or `performance`. A test enforces this.
- The sim advances with `step(dtMs, input)` and reports what happened as a list of plain events (`gatePassed`, `soldiersLost`, `crateBroken`). Sound, particles and shake listen to events. They never change rules.
- `src/view/` draws the state and plays the events. It holds no rules and no tuning numbers.
- `src/sound/` turns events into sounds. It reads a run and never changes it, and nothing waits for it.
- `tools/balance/` holds bots that play the sim through the same input a player has. They import only from `src/sim`.
- `src/scenes/` wires input, sim and view together. Keep scenes thin.

This is what lets tests play thousands of runs without a browser, and lets art and rules be built side by side.

## Fixed decisions

| Topic | Rule |
| --- | --- |
| Time | One run clock. It stops when the run is paused, drafting or over. No rule reads `scene.time.now`. The sim uses fixed 1/60 s steps with a cap on catch-up |
| Randomness | One seeded generator passed in. Same seed + same inputs = same run |
| Road | The sim's road has one fixed length and width, in its own units. Screen height never reaches the sim; the view stretches the road to fit |
| Frame time | A scene that steps the sim measures time from the `now` that Phaser passes to `update`, not from its smoothed `delta`, and skips anything past 100 ms |
| Counts | Squad and packs are integers. Sprites are drawn to match and carry no health |
| Content | Cars, powers, gates, enemies, patterns and modes are data tables with string ids. Adding one is a new row, plus behavior code only when it does something new |
| Modes | Campaign, endless and sprint are config objects given to the same sim: length, pattern deck, difficulty curve, slots, scoring |
| Coordinates | Logical width is always 720, whatever the canvas has: cameras are zoomed to it. Height varies from 1280 up to 1600 to fill tall phones. Positions come from layout helpers, never a hard-coded 1280 |
| Objects | Anything created often (bullets, soldiers, numbers, sparks) comes from a pool |
| Saves | Written at run end and on menu changes, never per kill. Versioned, and loading a damaged save never crashes. Every change is made to what is stored at that moment, so two tabs add up |
| Updates | A page never mixes two versions of the game. A new one is fetched whole and checked, and takes over only at launch |
| Missing files | A scene is never created without its art: the player is asked to try again |
| Naming | No terms from existing films or games: no Kamehameha, Time Stone, War Rig, War Boys, V8 Interceptor or similar |

## Saves and menus

- `src/save/` holds the player's save: pure functions that turn one save into the next, and one store that writes it. Scenes and views read it; only scenes and menu panels change it. The sim never sees it: a run is given its car, powers and upgrades.
- Menus are built from `src/view/ui/` and hold no prices or rules. Prices, effects and their words are in `src/sim/content/upgrades.ts`.
