# In-repo wiki plan

**Status:** phases 1 to 3 are done; phase 4 waits for production. No page has been approved yet: [how to approve one](#how-the-owner-reviews). Written 2026-12-24 against v0.1.2, which has since been merged into `main`.

**Decided by the owner on 2026-12-24:** the wiki is a reference and summary for the owner to review. Nothing goes to wiki.gg until the game is in production, so phase 4 waits and no export code is written before then. Page records keep the planned field names so that it stays possible.

## The short version

- **Where:** `docs/wiki/`, one short markdown page per thing, readable on GitHub on a phone.
- **Numbers:** `npm run wiki` imports the game's own tables and fills marked blocks in the pages. Nobody types a number.
- **Staying current:** `npm test` fails when a block doesn't match the tables. Prose is tied to the rule files it describes and flagged when they change.
- **Launch:** the same page records also render to wikitext. On wiki.gg the numbers live in data modules that only the bot writes, so balance updates never overwrite what the community wrote.
- **First:** merge v0.1, add tests to the deploy, then build the cars and powers pages end to end.

Three things in the repo change how this has to be done:

1. **The game this describes wasn't on `main`** when this was written. It has been merged since.
2. **A failing test blocks nothing today.** `main` has no branch protection, and the deploy workflow built without running tests (fixed in phase 0). See [Where the check runs](#where-the-check-runs).
3. **The game has moved on from some of the words in the request.** The wiki should use the words players see:

| Request | In the game | What the wiki covers |
| --- | --- | --- |
| 3 lanes | Free steering. Gates split the road in 2; many attacks mark 1 of 3 lanes | A page on the road, saying exactly that |
| Weapons and loadouts | One fixed gun per car | The gun is part of its car's page |
| Chests | Crates | Crates |
| Gates and power-ups | Gates change only the squad | Gates |
| Chest powers and perks | 23 powers, 3 levels each. No perks | Powers |
| Meta upgrades | Upgrades, unlocks, and a store for one-run help | One page each |

## 1. Data pages

### Where the data is

Everything is typed TypeScript in `src/sim/`, free of Phaser and the browser (a test enforces that). I bundled these tables with Vite and read them in plain Node, the way `npm run balance` does: it took about half a second.

| Page group | Source | Notes |
| --- | --- | --- |
| Cars and guns | `content/cars.ts` | 5 cars. Names, gun, rule, health |
| Powers | `content/powers.ts` | `POWER_TIERS` has numbers, `POWERS` has names and one line per level |
| Gates | `run/gateMath.ts`, `GATE` in `content/combat.ts`, `gates` in each mode | No table of gate types: values are computed during a run |
| Crates | `CRATE` in `content/combat.ts`, `crateHealth` in each mode, `BOOSTS` in `content/powers.ts` | |
| Enemies, hazards, bosses | `content/enemies.ts`, `PACK` and `RAMMER` in `content/combat.ts` | Names in `ENEMY_NAMES` |
| Upgrades | `content/upgrades.ts` | |
| Store | `content/supplies.ts` | |
| Scrap | `content/scrap.ts` | |
| Stages, unlocks, modes | `modes/campaign.ts`, `sprint.ts`, `endless.ts` | |

Not published: gate-and-enemy patterns (`content/patterns.ts`, about 50 rows), deck timing and the director's corrections. They change often and players can't see them.

### What is still in flux

| State | What | Effect on the wiki |
| --- | --- | --- |
| Settled by the owner | Car-as-build, squad, two-way gates, crates, no evolutions, three modes | Safe to write prose |
| Stable enough | String ids, 5 cars, 23 powers, 10 stages, 8 upgrade tracks | Safe as file names |
| **In flux** | Every number. The owner has played stages 1 and 2 and a sprint; the rest is balanced by bots only | Generated, never typed |
| **In flux** | Gate, pack and crate rules: all changed after the first playtest | Write prose, expect rewrites |
| **Very new** | The store (added 2026-12-24) | Generate it; keep the prose to a paragraph |
| Undecided | Music, final name | Left out |

Rows marked `Later` in `docs/V0_1_PLAN.md` never appear. The wiki describes what is in the build.

### Small changes to game code first

*Done in phases 1 and 2.* The generator must not hold second copies of game facts, so a few had to move:

- **Upgrade track names:** from `UpgradesScene.ts` to `content/upgrades.ts`. The scene imports them.
- **Enemy names:** add `ENEMY_NAMES` to `content/enemies.ts`, typed as a `Record` over the pack, vehicle and hazard ids. A new enemy without a name then fails the type check.
- **Buried constants players feel:** for example the ×2 and ×1.5 factors in `Director.ts` and the Nitro Lance's burn time. Move one when a page needs it, not all at once.

### How the generator works

```
game tables -> page records -> markdown blocks (now)
                            -> wikitext + data modules (launch)
```

A **page record** is plain data: `id`, `title`, `kind`, `summary`, `image`, `fields`, `tables`, `links`, `categories`. Both outputs come from it, which is what makes the launch an export rather than a rewrite. Think of it as one master model with two drawing formats.

| Path | Role |
| --- | --- |
| `tools/wiki/core/` | Record type, renderers, checks. Knows nothing about this game |
| `tools/wiki/game/` | Reads the tables, returns page records |
| `scripts/wiki.mjs` | `npm run wiki`: bundles and writes files, modelled on `scripts/balance.mjs` |
| `tests/wiki/` | The checks |
| `docs/wiki/` | The pages |

Rules for the game side:

- **Call the game's functions, don't redo their maths:** `upgradeCar`, `priceOf`, `carTrackWords`, `stageMode`, `sampleCurve`, `gateLabel`. `carFacts` (`src/view/menu/carNumbers.ts`) is already free of Phaser and supplies the garage's own numbers, so wiki and game agree.
- **Use players' units:** seconds, percent, and metres at 20 road units each, as in the garage.
- **Label every field.** The power tiers use 55 different field names. A typed label table (name, unit), with overrides where one word means two things (`rate`, `reach`), makes an unlabelled new field a compile error rather than a silent gap.
- **Same input, same bytes.** No dates or commit ids. The game version appears only on the index page.

### One file, two owners

Generated text sits between markers that GitHub doesn't show. The generator rewrites only what is inside them, so tips can live on the same page as the numbers. As built, the title is inside the block too, so a rename reaches it, and the links at the foot are a second small block; write between the two.

```markdown
# Saw Blades

<!-- wiki:begin power.saw_blades -->
Blades cut whatever gets close.

| | |
| --- | --- |
| Type | Car |
| Unlock | From the start |

| Level | 1 | 2 | 3 |
| --- | --- | --- | --- |
| Blades | 2 | 3 | 3 |
| Damage a second | 150 | 260 | 270 |
| Reach past the squad | 1.3 m | 1.5 m | 1.5 m |
| Outer ring damage | – | – | 190 |

**Level 3:** A second, wider ring of blades.
<!-- wiki:end -->

## Tips

Written by hand; the generator never touches this.
```

### The check

`tests/wiki/` renders everything in memory and compares it with the files. It fails on:

- a block that is out of date, naming the page and saying "run `npm run wiki`"
- a missing page, or a page whose subject no longer exists (it is never deleted automatically, since it may hold tips)
- a broken link between pages, a duplicate title, or a character MediaWiki titles don't allow
- the game's name anywhere in the pages

The comparison ignores line endings, and a `.gitattributes` line keeps the pages on LF, so a Windows checkout doesn't fail for no reason.

### Where the check runs

| Where | Today | Needed |
| --- | --- | --- |
| On the machine | `npm test` | Nothing: the wiki tests are part of it |
| Every push and pull request | `ci.yml` runs `npm test` | Nothing |
| Merging into `main` | Nothing is required | **Owner:** a ruleset on `main` that requires the CI job `check` |
| Deploying the site | `github-pages.yml` runs `npm test` before the build (added in phase 0) | Nothing |

Without the ruleset, a stale page turns CI red but can still land. The deploy step is a second lock: even then, the live game wouldn't update. No pre-commit hook: agents work in fresh clones where hooks aren't installed.

### `STATS.md`

Its number tables left in phase 2; it links to the wiki instead. It keeps what can't be generated: targets, formulas, bot measurements, assumptions, and what to change first.

## 2. Prose pages

*Done in phase 3.* Gates and crates have their prose on the data page, between its numbers. As built, the map of watched files is `tools/wiki/game/watch.ts`, typed so that a new car, power, enemy or boss doesn't compile without a row. It also covers the rule sentences on data pages, so a change to one power's file flags that power. Tables of numbers aren't watched: the generator covers them. The list below is the first plan.

| Page | Covers | Watches (in `src/sim/`) |
| --- | --- | --- |
| How a run works | Start to finish, the three modes, winning, losing | `run/Run.ts`, `modes/` |
| The road | Steering, gate halves, attack lanes, yellow warnings | `run/Car.ts`, `run/Warnings.ts`, `run/Formation.ts` |
| Squad and fighting | Trading one for one, squad fire, Overdrive, dodging | `run/Squad.ts`, `run/Soldiers.ts`, `run/Packs.ts` |
| Gates | Kinds, charging, reds turning green, sliding gates | `run/Gates.ts`, `run/gateMath.ts` |
| Crates | Breaking them, the draft, slots, rerolls | `run/Crates.ts`, `run/draft.ts`, `run/PowerBook.ts` |
| Progression | Scrap, upgrades, refunds, unlocks, the store | `content/scrap.ts`, `content/upgrades.ts`, `content/supplies.ts` |
| Tips | A first run, choosing gates, when to skip a crate, each boss | Links to the pages above |

Agents write these from the code, not from older docs. A tip must follow from a rule, or from a measurement in `STATS.md`, and say so if only bots have confirmed it.

### Numbers inside sentences

Prose may not contain a typed number. It uses a **fact**, which the generator fills in:

```markdown
A full trade takes about <!-- fact:pack.tradeMs -->0.5 s<!-- /fact -->.
```

On GitHub this reads as "about 0.5 s". The check fails on any digit outside a fact. Small counts are written as words ("two gates").

### How drift gets caught

Numbers are covered by the check. Rules are harder: no test can read a sentence and know it has become false. Three layers:

1. **A rule in `AGENTS.md`** (below), so the page changes along with the mechanic.
2. **Watched files.** `docs/wiki/reviewed.json` stores a fingerprint of each page's watched files, ignoring comments and whitespace. When one changes, the check names the page. The author changes the words and runs `npm run wiki -- updated gates`, which refuses if they are the same as before, or records why they still hold: `npm run wiki -- still-true gates "renamed a variable"`. The reason is kept there and shows up in the diff. Plain `npm run wiki` never changes a fingerprint.
3. **Coverage.** Every file in `src/sim/run/` must be watched by a page or listed as "players never notice". A new mechanic can't arrive without someone deciding which.

The weak point is layer 2: an agent can wave a change through. That is why a reason is required and visible. Layers 2 and 3 fail `npm test`.

### The rule for `AGENTS.md`

`AGENTS.md` is the only agent instruction file here, so no `CLAUDE.md` is needed. The rule is under [Conventions](../AGENTS.md#conventions).

### How the owner reviews

- **While playing:** open `docs/wiki/README.md` on the phone. It shows the game version and links everything within two taps.
- **After a change:** the agent's summary or pull request lists each changed prose page in one line, linked to the rendered page on that branch. No reading raw diffs.
- **Approving:** say "the gates page is right" and the agent runs `npm run wiki -- approve gates`, which stores a fingerprint of the prose. The index marks each prose page **approved**, **changed since approved** or **not reviewed**. Changed facts don't reset an approval; changed sentences do. Until the owner says so, a page stays **not reviewed**: agents never approve on their own judgment.
- **When page and game disagree:** report it as a question, not as a wiki bug. Sometimes the page has the intent and the game is wrong.

## Reading on a phone

- One subject a page, the answer in the first line, tips last.
- Tables at most four narrow columns. Overviews use two or three columns and link to the details; anything wider becomes a list.
- No YAML front matter: GitHub draws it as a table at the top. Metadata lives in the page records and `reviewed.json`.
- Relative links only, and a link back to the index at the foot of each page.
- Images at a fixed small width, with alt text. Nothing depends on color or on HTML layout.

## 3. Launch export

### Pages and names

| | In the repo | On wiki.gg |
| --- | --- | --- |
| Key | The game's id: `powers/saw_blades.md` | Kept as the infobox's `id` |
| Title | First heading, from `displayName` | Page title: `Saw Blades` |
| Overview | `powers/README.md` | `Powers` |
| Image | `images/power_saw_blades.png` | `File:Power saw blades.png` |
| Index | `README.md` | Main page |

- **Renames are cheap.** A new `displayName` changes the title but not the path, so repo links hold. After launch the exporter moves the page and leaves a redirect.
- **Clashes** get a suffix by kind, such as `Mule (car)`, only when two titles are equal.
- **The game's name** exists once, in the exporter's settings. Pages say "the game", and wikitext uses `{{SITENAME}}`. It can't be avoided in the wiki's address, so request the wiki only once the name is final. wiki.gg offers [only its own subdomains](https://support.wiki.gg/wiki/FAQ).

### Templates

wiki.gg staff [give more help with DRUID infoboxes](https://support.wiki.gg/wiki/Infobox) than with other kinds, so target those. They run on Scribunto (Lua modules), which wiki.gg [enables by default](https://support.wiki.gg/Extensions).

| Template | Fields besides the common ones |
| --- | --- |
| `Infobox car` | `health`, `steering`, `gun`, `damage_per_second`, `damage_per_shot`, `shots_per_second`, `range`, `special` |
| `Infobox power` | `type`, `needs_squad`, `level_3` |
| `Infobox enemy` | `type`, `health`, `soldiers_lost`, `car_damage`, `first_stage`, `weak_point` |
| `Infobox stage` | `number`, `look`, `introduces`, `bosses`, `rewards` |
| `Infobox upgrade` | `applies_to`, `per_level`, `levels`, `total_cost` |
| `Level table` | One row per field, one column per level |
| `Stat` | One number inside a sentence |
| `Navbox` | Links to everything of the same kind |

Common fields: `id`, `title`, `image`, `summary`, `unlock`. Names are lower case with underscores, values are finished text including the unit, and an absent field is left out. The page records use these same names from the first day; the exporter has no translation table.

### Numbers live apart from pages

The exporter writes one module per kind, such as `Module:Data/Powers`. A page holds little more than:

```
{{Infobox power|id=saw_blades}}
{{Level table|power|saw_blades}}

== Tips ==
...
```

A fact in prose becomes `{{Stat|pack.tradeMs}}`. This matters most after launch: a balance patch rewrites a few data modules and no pages, so the bot and the community never edit the same text. Cargo, the wiki database extension, isn't needed for this. It is [on request](https://support.wiki.gg/Extensions) and can come later if readers want sortable queries.

### Categories

One per kind (`Cars`, `Powers`, `Enemies`, `Bosses`, `Stages`, `Upgrades`, `Mechanics`), plus useful cuts the data already knows: `Squad powers`, `Gun powers`, `Gate powers`, `Car powers`, `Starting powers`. Templates set them from the data, so nobody types them. The prose converter supports only the markdown the pages use (headings, lists, small tables, links, bold), and the check rejects anything else.

### The export run

`npm run wiki -- export` writes everything to an ignored folder for inspection. A separate `push` command uploads it through the [MediaWiki API](https://www.mediawiki.org/wiki/API:Edit):

1. Log in with a [bot password](https://www.mediawiki.org/wiki/Manual:Bot_passwords) from the environment, never from the repo.
2. Upload templates and modules, then images, data modules, pages and the navigation.
3. **Data modules:** overwrite when different. **Pages:** create only, never overwrite.
4. Go slowly, back off when told to, skip what is unchanged, and print a summary. A second run should change nothing.

Rehearse on a local MediaWiki with Scribunto and the DRUID templates before touching the real wiki.

### What can't be exported automatically

- Requesting the wiki, which is [decided case by case](https://support.wiki.gg/wiki/Help:New_Wiki) and may take a while
- Installing DRUID, theme, logo, site-wide CSS, extensions and user rights
- Main page layout, community rules and moderation
- Screenshots and clips
- Bringing community edits back into the repo

### Not confirmed

wiki.gg's site is blocked from this environment, so the facts above come from search extracts of its help pages. I found no clear answer on wikis for unreleased games, bot rate limits, or which license a new wiki gets: some show CC BY-SA 4.0, another a non-commercial version. Ask wiki.gg before phase 4, because the license also covers any art uploaded.

## Sharing with the sibling game

I haven't seen the other repo, so what is shared is a contract, not code that assumes its language.

| Shared | Per game |
| --- | --- |
| Page record format and common fields | Which kinds of page exist |
| Markers, facts, `reviewed.json`, the `AGENTS.md` rule | Reading the tables |
| `Level table`, `Stat`, `Navbox`, and the enemy, stage and upgrade infoboxes | Infoboxes such as `car` |
| Phone rules, naming, categories by kind | Titles, prose, images |
| Exporter | Wiki address and game name |

`tools/wiki/core/` may not import game code, and a test enforces it. If the other game isn't TypeScript, it writes its page records as JSON and runs the same core with Node. Start by copying the folder, with a version number in it. Make it a package only if keeping two copies in step becomes a chore.

## 4. Phases

| Phase | Build | Done when |
| --- | --- | --- |
| 0. Ground | Merge v0.1. Tests in the deploy workflow. Ruleset on `main` | A failing test can neither merge nor deploy |
| 1. One slice (*done*) | Core, markers, facts, check. Pages for **cars and powers**, and the index. The `AGENTS.md` rule | Changing a car's health fails CI until `npm run wiki` is run, and the owner likes the pages on a phone |
| 2. All data (*done*) | Gates, crates, enemies, bosses, stages, modes, upgrades, store, scrap. Trim `STATS.md` | No number is typed in two places |
| 3. Prose (*built, approvals open*) | The seven pages, approval marks, images from `npm run art`. Watched files fail the check | The owner has approved every prose page |
| 4. Launch (**waits for production**) | Templates, exporter, rehearsal, then the real wiki | A second push changes nothing |

**Build first:** phase 1 with cars and powers only. They have the cleanest tables and the most useful pages, and they test the hard parts: per-level tables, units, special rules and unlocks. Settle the look there before making the other pages. Copy to the sibling game after phase 1, before both have drifted apart.

**Images:** the art is packed into sheets that GitHub can't crop, so `npm run art` also puts cars, bosses, enemies and icons together as small PNGs (under half a megabyte in all). They stand on a slate plate that suits light and dark mode. The check only looks for missing and unused ones; comparing bytes would fail across machines.

## Open questions for the owner

| # | Question | My pick | Why |
| --- | --- | --- | --- |
| 1 | When does v0.1 go to `main`? | *Done 2026-12-24* | Everything here reads its tables |
| 2 | Will you add the ruleset on `main`? | Yes | Without it, stale pages can land. Direct pushes to `main` would have to pass CI first |
| 3 | Are spoilers fine? The repo is public, so the wiki is too | Yes, with the last boss on its own page | The code already shows everything |
| 4 | Exact numbers for everything? | Yes, except the director's corrections | Players will work them out anyway |
| 5 | May the number tables leave `STATS.md`? | *Done in phase 2* | Two copies would drift |
| 6 | After launch, who owns the prose? | The wiki; the repo keeps owning numbers | Merging edits both ways costs more than it gives |
| 7 | Is copying art to a freely licensed wiki fine? | Decide when wiki.gg confirms the license | It can't be taken back |
| 8 | Final name? | Needed only for phase 4 | It fixes the wiki's address |
