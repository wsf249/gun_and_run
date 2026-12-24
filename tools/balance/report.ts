import { ALL_CAR_IDS, getCar, hasSoldiers, type CarId } from '../../src/sim/content/cars';
import { ALL_POWER_IDS, POWERS, type PowerId } from '../../src/sim/content/powers';
import { ALL_SUPPLIES, NO_SUPPLIES, SUPPLY, powersFor, priceOfSupplies, withoutSupply, type Supplies, type SupplyId } from '../../src/sim/content/supplies';
import type { RunUpgrades } from '../../src/sim/content/upgrades';
import { STAGES, getStage, stageMode, unlockedBefore } from '../../src/sim/modes/campaign';
import { ENDLESS } from '../../src/sim/modes/endless';
import { SPRINT } from '../../src/sim/modes/sprint';
import type { ModeConfig } from '../../src/sim/modes/types';
import { Rng } from '../../src/sim/rng';
import { TYPICAL_SCRAP, spendAsUsual, typicalPlayer } from '../../src/sim/modes/typical';
import type { DamageSource } from '../../src/sim/run/events';
import { ALL_BOTS, type BotName } from './bots';
import { watchChoices, type Choices, type PackRecord } from './choices';
import { MOST_TRIES, playCareer, type Career, type StageRecord } from './career';
import { watchPacing, type Pacing } from './pacing';
import type { Person } from './people';
import { playRun, type PlayOptions, type PlayedRun, type Tally } from './play';
import { columns, mean, meanPm, pct, quantile, sharePm, shareError, signed, sum } from './stats';

/** One line, or a few: the same thing played `samples` times. Samples share nothing, so any thread can play any of them. */
export interface Row {
  readonly samples: number;
  play(sample: number): unknown;
  print(all: readonly unknown[]): string;
}

export interface Section {
  readonly title: string;
  readonly header: string;
  readonly rows: readonly Row[];
  /** Too slow or too noisy for the quick report. */
  readonly deep?: true;
}

function row<T>(samples: number, play: (sample: number) => T, print: (all: readonly T[]) => string): Row {
  return { samples, play, print: (all) => print(all as readonly T[]) };
}

export interface Summary {
  readonly runs: readonly PlayedRun[];
  readonly finished: number;
  readonly peak: number;
  /** Share of runs that lost half the squad at least once before the charge. */
  readonly halved: number;
  readonly crates: number;
  readonly lines: number;
  readonly score: number;
  readonly damage: Readonly<Record<'car' | 'squad' | 'powers', number>>;
}

function shareOf(run: PlayedRun, source: DamageSource): number {
  const { damage } = run.result.stats;
  return (damage[source] ?? 0) / (sum(Object.values(damage)) || 1);
}

function summaryOf(runs: readonly PlayedRun[]): Summary {
  const car = mean(runs.map((r) => shareOf(r, 'car')));
  const squad = mean(runs.map((r) => shareOf(r, 'squad')));
  return {
    runs,
    finished: mean(runs.map((r) => Number(r.result.won))),
    peak: mean(runs.map((r) => r.result.squadPeak)),
    halved: mean(runs.map((r) => Number(r.deepestDrop >= 0.5))),
    crates: mean(runs.map((r) => r.result.stats.cratesBroken)),
    lines: mean(runs.map((r) => r.result.linesBroken)),
    score: mean(runs.map((r) => r.result.score)),
    damage: { car, squad, powers: 1 - car - squad },
  };
}

export function summarize(seeds: number, options: PlayOptions = {}): Summary {
  return summaryOf(Array.from({ length: seeds }, (_, i) => playRun(1 + i, options)));
}

const seconds = (ms: number): string => (ms / 1000).toFixed(0);
const range = (values: readonly number[], print: (n: number) => string = String): string => [0.1, 0.5, 0.9].map((q) => print(quantile(values, q))).join('/');
const damageOf = ({ damage: { car, squad, powers } }: Summary): string => [car, squad, powers].map((share) => Math.round(share * 100)).join('/');
const squadOver = (runs: readonly PlayedRun[]): string => runs[0]!.squadAt.map((_, i) => String(Math.round(mean(runs.map((r) => r.squadAt[i]!)))).padStart(2)).join(' ');

/** The car, powers and garage levels a player has on reaching a stage. */
export function loadoutFor(stage: number): PlayOptions {
  const { car, upgrades } = typicalPlayer(stage);
  return { car, unlocked: unlockedBefore(stage).powers, upgrades };
}

const AVERAGE: Person = { skill: 1 };

// What players do with what the road offers.

/** Every road, with the car of the time. The Nomad has no squad to look at, so the Longhorn stands in for it. */
function roads(): readonly { readonly name: string; readonly options: PlayOptions }[] {
  const onFoot = (options: PlayOptions): PlayOptions => (options.car === 'nomad' ? { ...options, car: 'longhorn' } : options);
  return [
    { name: 'sprint', options: { mode: SPRINT } },
    ...STAGES.map(({ number, name }) => ({ name: `${number} ${name}`, options: { mode: stageMode(number), ...onFoot(loadoutFor(number)) } })),
    { name: 'endless', options: { mode: ENDLESS, ...loadoutFor(6) } },
  ];
}

function watched(seed: number, options: PlayOptions): { readonly run: PlayedRun; readonly choices: Choices } {
  const { onStep, onEvent, result } = watchChoices();
  const run = playRun(seed, { ...options, onStep, onEvent });
  return { run, choices: result() };
}

const CHOICES_WIDTHS = [-18, 6, 7, 7, 6, 9, 6, 7, 8, 6, 5, 7, 8, 8, 8];
const CHOICES_HEADER = columns(CHOICES_WIDTHS, ['road', 'pairs', 'better', 'rising', 'raise', 'red>green', 'crates', 'broken', 'crashed', 'packs', 'shot', 'fought', 'avoided', 'met', 'c/s/p %']);

function choicesRow(name: string, options: PlayOptions, seeds: number): Row {
  return row(seeds, (i) => watched(9000 + i, { bot: AVERAGE, ...options }), (all) => {
    const gates = all.flatMap(({ choices }) => choices.gates);
    const told = gates.filter(({ firstBetter }) => firstBetter !== null);
    const adds = gates.flatMap(({ add }) => (add === null ? [] : [add]));
    const green = adds.filter(({ from }) => from > 0);
    const red = adds.filter(({ from }) => from < 0);
    const crates = (read: (c: Choices['crates']) => number): number => sum(all.map(({ choices }) => read(choices.crates)));
    const packs = all.flatMap(({ choices }) => choices.packs);
    const fate = (wanted: string): string => pct(mean(packs.map((p) => Number(p.fate === wanted))));
    return columns(CHOICES_WIDTHS, [
      name,
      (gates.length / all.length).toFixed(1),
      sharePm(told.map(({ firstBetter }) => firstBetter === true)),
      pct(mean(green.map(({ rising }) => Number(rising)))),
      signed(mean(green.map(({ from, to }) => to - from)), 1),
      red.length < 5 ? '-' : `${pct(mean(red.map(({ to }) => Number(to > 0))))} of ${red.length}`,
      (crates((c) => c.seen) / all.length).toFixed(1),
      pct(crates((c) => c.broken) / crates((c) => c.seen)),
      pct(crates((c) => c.crashed) / crates((c) => c.seen)),
      (packs.length / all.length).toFixed(1),
      fate('shot'),
      fate('fought'),
      fate('avoided'),
      pct(mean(packs.filter((p) => p.fate !== 'shot').map((p) => p.met))),
      damageOf(summaryOf(all.map(({ run }) => run))),
    ]);
  });
}

const DODGER_WIDTHS = [-18, 6, 9, 8, 10, 10, 8];
const DODGER_HEADER = columns(DODGER_WIDTHS, ['road', 'packs', 'raiders', 'met', 'leapers', 'weavers', 'better']);

/** Someone who only ever dodges: how often it works, and whether it leaves the better gate within reach. */
function dodgerRow(name: string, options: PlayOptions, seeds: number): Row {
  return row(seeds, (i) => watched(500 + i, { ...options, bot: 'dodger', godMode: true }).choices, (all) => {
    const packs = all.flatMap((choices) => choices.packs).filter((p) => p.fate !== 'shot');
    const of = (kind: PackRecord['kind']): readonly PackRecord[] => packs.filter((p) => p.kind === kind);
    const avoided = (some: readonly PackRecord[]): string => (some.length < 5 ? '-' : sharePm(some.map((p) => p.fate === 'avoided')));
    const told = all.flatMap(({ gates }) => gates).filter(({ firstBetter }) => firstBetter !== null);
    return columns(DODGER_WIDTHS, [
      name,
      (packs.length / all.length).toFixed(1),
      avoided(of('raider')),
      pct(mean(of('raider').map((p) => p.met))),
      avoided(of('leaper')),
      avoided(of('weaver')),
      pct(mean(told.map(({ firstBetter }) => Number(firstBetter)))),
    ]);
  });
}

const THINKING_WIDTHS = [-18, 9, 9, 8, 12, 12];
const THINKING_HEADER = columns(THINKING_WIDTHS, ['road', 'thinks', 'counts', 'gain', 'peak', 'peak']);

/** What weighing a gate against the squad, the raiders and the shots left is worth over going for the bigger number. */
function thinkingRow(name: string, options: PlayOptions, seeds: number): Row {
  const people: readonly Person[] = [AVERAGE, { ...AVERAGE, countsOnly: true }];
  return row(seeds, (i) => people.map((bot) => playRun(7000 + i, { ...options, bot })), (all) => {
    // Points and metres where nothing can be won.
    const good = (run: PlayedRun): number => (options.mode!.stage === null ? run.result.score : Number(run.result.won) * 100);
    const [thinks, counts] = [0, 1].map((who) => all.map((runs) => good(runs[who]!))) as [number[], number[]];
    const peak = (who: number): string => meanPm(all.map((runs) => runs[who]!.result.squadPeak), 0);
    return columns(THINKING_WIDTHS, [name, mean(thinks).toFixed(0), mean(counts).toFixed(0), meanPm(thinks.map((n, i) => n - counts[i]!), 0), peak(0), peak(1)]);
  });
}

// The sprint.

const SPRINT_WIDTHS = [-10, -8, 7, 20, 8, 6, 6, 8, 8, 14, 9, 5];
const SPRINT_HEADER = columns(SPRINT_WIDTHS, ['car', 'who', 'done', 'squad, 7 samples', 'peak', 'halved', 'crates', 'c/s/p %', 'lines', 'score', 'mean', 'gauge']);

function sprintRow(car: CarId, bot: BotName, seeds: number): Row {
  return row(seeds, (i) => playRun(1 + i, { car, bot }), (runs) => {
    const s = summaryOf(runs);
    const scores = runs.map((r) => r.result.score);
    return columns(SPRINT_WIDTHS, [
      car,
      bot,
      sharePm(runs.map((r) => r.result.won)),
      squadOver(runs),
      range(runs.map((r) => r.result.squadPeak)),
      pct(s.halved),
      s.crates.toFixed(1),
      damageOf(s),
      range(runs.map((r) => r.result.linesBroken)),
      range(scores),
      meanPm(scores, 0),
      pct(mean(runs.map((r) => r.ruleLevel))),
    ]);
  });
}

// Campaign stages.

/** Seconds per boss, over the fights that were won, and how many of them were. */
function fights(runs: readonly PlayedRun[]): string {
  const met = new Map<string, (number | null)[]>();
  for (const run of runs) for (const { id, ms } of run.bosses) met.set(id, [...(met.get(id) ?? []), ms]);
  return [...met]
    .map(([id, all]) => {
      const won = all.filter((ms) => ms !== null);
      return `${id} ${won.length === 0 ? '-' : seconds(quantile(won, 0.5))}s ${pct(won.length / all.length)}`;
    })
    .join(', ');
}

/** The biggest entries of what runs lost, as shares of it. */
function worst(tallies: readonly Tally[], most: number): string {
  const total: Record<string, number> = {};
  for (const tally of tallies) for (const [name, amount] of Object.entries(tally)) total[name] = (total[name] ?? 0) + amount;
  const all = sum(Object.values(total)) || 1;
  return Object.entries(total).sort((a, b) => b[1] - a[1]).slice(0, most).map(([name, amount]) => `${name} ${Math.round((amount / all) * 100)}`).join(' ');
}

const STAGE_WIDTHS = [-18, -10, 7, 4, 20, 4, 6, 6, 8, 5, -42, -40];
const STAGE_HEADER = columns(STAGE_WIDTHS, ['stage', 'car', 'won', 'secs', 'squad, 7 samples', 'peak', 'halved', 'crates', 'c/s/p %', 'scrap', 'bosses: median seconds, share beaten', 'car health lost to, %']);

function stageRow(stage: number, options: PlayOptions, seeds: number): Row {
  const all = { mode: stageMode(stage), bot: AVERAGE, ...loadoutFor(stage), ...options };
  return row(seeds, (i) => playRun(1 + stage * 1000 + i, all), (runs) => {
    const s = summaryOf(runs);
    const won = runs.filter((run) => run.result.won);
    return columns(STAGE_WIDTHS, [
      `${stage} ${getStage(stage).name}`,
      all.car!,
      sharePm(runs.map((r) => r.result.won)),
      seconds(mean((won.length > 0 ? won : runs).map((run) => run.result.timeMs))),
      squadOver(runs),
      String(Math.round(s.peak)),
      pct(s.halved),
      s.crates.toFixed(1),
      damageOf(s),
      String(Math.round(mean(runs.map((run) => run.result.scrap)))),
      fights(runs),
      worst(runs.map((run) => run.carLost), 5),
    ]);
  });
}

/** One stage, every car a player has by then: how often each wins. */
function carsRow(stage: number, seeds: number): Row {
  const { cars } = unlockedBefore(stage);
  const base = { mode: stageMode(stage), bot: AVERAGE, ...loadoutFor(stage) };
  return row(
    seeds,
    (i) => cars.map((car) => playRun(1 + stage * 1000 + i, { ...base, car }).result.won),
    (all) => {
      const shares = cars.map((_, c) => all.map((wins) => wins[c]!));
      const rates = shares.map((wins) => mean(wins.map(Number)));
      return columns(CARS_WIDTHS, [
        `${stage} ${getStage(stage).name}`,
        ...ALL_CAR_IDS.map((_, c) => (shares[c] === undefined ? '-' : sharePm(shares[c]))),
        `${Math.round((Math.max(...rates) - Math.min(...rates)) * 100)}`,
      ]);
    },
  );
}
const CARS_WIDTHS = [-18, ...ALL_CAR_IDS.map(() => 10), 6];
const CARS_HEADER = columns(CARS_WIDTHS, ['stage', ...ALL_CAR_IDS, 'spread']);

// Whole campaigns.

const levelsText = ({ car, shared }: RunUpgrades): string =>
  `${car.weapon}/${car.armor}/${car.speed}/${car.special} ${shared.start_squad}/${shared.squad_cap}/${shared.rerolls}/${shared.scrap_income}`;

const PLAYERS: readonly Career[] = [
  { name: 'learner', best: { skill: 1 }, learns: true },
  { name: 'average', best: { skill: 1 }, learns: false },
];
/** The same people with one limit guessed differently, and others who end up better or worse. */
const OTHER_PLAYERS: readonly Career[] = [
  { name: 'slow learner, never quite average', best: { skill: 0.7 }, learns: true },
  { name: 'good player', best: { skill: 1.5 }, learns: true },
  { name: 'learner, reacts 40% later', best: { skill: 1, delay: 1.4 }, learns: true },
  { name: 'learner, reacts 40% sooner', best: { skill: 1, delay: 0.6 }, learns: true },
  { name: 'learner, aims twice as badly', best: { skill: 1, aim: 2 }, learns: true },
  { name: 'learner, 60% more lapses', best: { skill: 1, lapses: 1.6 }, learns: true },
  { name: 'learner, half the lapses', best: { skill: 1, lapses: 0.5 }, learns: true },
  { name: 'learner who never leaves the Rustbucket', best: { skill: 1 }, learns: true, drives: () => 'rustbucket' },
];

const CAREER_WIDTHS = [-10, -18, 9, 8, 7, 6, 7, -28];
const CAREER_HEADER = columns(CAREER_WIDTHS, ['who', 'stage', 'tries', '90th', 'minutes', 'scrap', 'assumed', 'weapon/armor/speed/special squad/cap/rerolls/scrap']);

function careerRow(career: Career, seeds: number): Row {
  return row(seeds, (i) => playCareer(i + 1, career), (all) =>
    STAGES.map(({ number, name }, i) => {
      const at = all.map((stages) => stages[i]!);
      const scrap = Math.round(mean(at.map((s) => s.scrap)));
      const tries = at.map((s) => s.tries);
      return columns(CAREER_WIDTHS, [
        i === 0 ? career.name : '',
        `${number} ${name}`,
        meanPm(tries),
        String(quantile(tries, 0.9)),
        mean(at.map((s) => s.minutes)).toFixed(0),
        String(scrap),
        String(TYPICAL_SCRAP[number]),
        levelsText(spendAsUsual(scrap).upgrades),
      ]);
    }).join('\n'));
}

const TRIES_WIDTHS = [-40, ...STAGES.map(() => 5), 7, 9];
const TRIES_HEADER = columns(TRIES_WIDTHS, ['who, tries per stage', ...STAGES.map(({ number }) => String(number)), 'minutes', 'stuck']);

function triesRow(career: Career, seeds: number): Row {
  const last = (stages: readonly StageRecord[]): StageRecord => stages.at(-1)!;
  return row(seeds, (i) => playCareer(i + 1, career), (all) =>
    columns(TRIES_WIDTHS, [
      career.name,
      ...STAGES.map((_, i) => mean(all.map((stages) => stages[i]!.tries)).toFixed(1)),
      mean(all.map((stages) => last(stages).minutes)).toFixed(0),
      pct(mean(all.map((stages) => Number(stages.some(({ tries }) => tries >= MOST_TRIES))))),
    ]));
}

// Endless.

const ENDLESS_WIDTHS = [-10, -10, 14, 9, 20, 4, 6, 6, 8, 5, -56];
const ENDLESS_HEADER = columns(ENDLESS_WIDTHS, ['who', 'car', 'minutes', 'metres', 'squad to 5:00', 'peak', 'halved', 'crates', 'c/s/p %', 'scrap', 'bosses']);

function endlessRow(who: string, bot: Person, car: CarId, seeds: number, unlocked: readonly PowerId[], upgrades?: RunUpgrades): Row {
  const options = { mode: ENDLESS, bot, car, unlocked, ...(upgrades === undefined ? {} : { upgrades }) };
  return row(seeds, (i) => playRun(1 + i, options), (runs) => {
    const s = summaryOf(runs);
    return columns(ENDLESS_WIDTHS, [
      who,
      car,
      range(runs.map((run) => run.result.timeMs / 60_000), (n) => n.toFixed(1)),
      meanPm(runs.map((run) => run.result.distance), 0),
      squadOver(runs),
      String(Math.round(s.peak)),
      pct(s.halved),
      s.crates.toFixed(1),
      damageOf(s),
      String(Math.round(mean(runs.map((run) => run.result.scrap)))),
      fights(runs),
    ]);
  });
}

// The store.

/** Every power from the one that wins most campaign runs to the one that wins fewest ("Powers as a pick"). */
const BEST_FIRST: readonly PowerId[] = [
  'executioner', 'plating', 'tesla_coil', 'side_guns', 'nitro_lance', 'drone_wingman', 'oil_fire', 'field_medic', 'mortar_crew', 'salvage_crew', 'emp_pulse', 'recruiter',
  'war_drums', 'riot_shields', 'extra_barrel', 'molotovs', 'ricochet', 'gate_jammer', 'ram_plate', 'last_stand', 'sharpshooters', 'saw_blades', 'volatile_cargo',
];
/** How many powers somebody is after. */
const BUILD_SIZE = 6;

/** Everything at once, for someone who ranks powers like this. */
const allSupplies = (ranked: readonly PowerId[]): Supplies => ({ start_power: ranked[0]!, order: ranked[1]!, leave_out: ranked.slice(-SUPPLY.leaveOut), rerolls: true, soldiers: true, plates: true });
const only = (all: Supplies, wanted: SupplyId): Supplies => ALL_SUPPLIES.filter((id) => id !== wanted).reduce(withoutSupply, all);

const STORE_WIDTHS = [-10, -13, 6, ...[6, 7, 8, 9, 10].map(() => 9), 12, 8, 14, 9];
const storeHeader = (columnsOf: readonly string[], result: string): string => columns(STORE_WIDTHS, ['who', 'bought', 'price', ...columnsOf, result, 'scrap', 'more scrap', 'per 100']);

interface Shopper {
  readonly name: string;
  readonly skill: number;
  /** After the strongest powers there are, rather than a build of their own fancy. */
  readonly expertBuild: boolean;
}

/** The same roads with and without each thing on sale, and with upgrades for the price of everything instead. */
function storeRow({ name: who, skill, expertBuild }: Shopper, stages: readonly number[], roadAt: (stage: number) => PlayOptions, good: (run: PlayedRun) => number, seeds: number): Row {
  const names = ['nothing', ...ALL_SUPPLIES, 'everything', 'upgrades'];
  const digits = 0;
  return row(
    seeds,
    (i) => stages.map((stage, r) => {
      const seed = 40_000 + r * 1000 + i;
      const road = roadAt(stage);
      const pool = powersFor(road.unlocked!, hasSoldiers(getCar(road.car!)));
      const ranked = expertBuild ? BEST_FIRST.filter((id) => pool.includes(id)) : new Rng(seed ^ 0x51ed27).shuffle(pool);
      const bot: Person = { skill, build: ranked.slice(0, BUILD_SIZE) };
      const all = allSupplies(ranked);
      const price = priceOfSupplies(all);
      const played = (options: Partial<PlayOptions>, paid: number): { good: number; scrap: number; price: number } => {
        const run = playRun(seed, { ...road, bot, ...options });
        return { good: good(run), scrap: run.result.scrap, price: paid };
      };
      return [
        ...[NO_SUPPLIES, ...ALL_SUPPLIES.map((id) => only(all, id)), all].map((supplies) => played({ supplies }, priceOfSupplies(supplies))),
        played({ upgrades: spendAsUsual(TYPICAL_SCRAP[stage - 1]! + price).upgrades }, price),
      ];
    }),
    (all) =>
      names.map((name, b) => {
        const pairs = all.flatMap((ofRoads) => ofRoads.map((runs) => ({ plain: runs[0]!, bought: runs[b]! })));
        const { price } = pairs[0]!.bought;
        const more = pairs.map(({ plain, bought }) => bought.scrap - plain.scrap);
        const gain = pairs.map(({ plain, bought }) => bought.good - plain.good);
        return columns(STORE_WIDTHS, [
          b === 0 ? who : '',
          name,
          String(price),
          ...[6, 7, 8, 9, 10].map((_, r) => (r < stages.length ? mean(all.map((ofRoads) => ofRoads[r]![b]!.good)).toFixed(digits) : '')),
          b === 0 ? mean(pairs.map(({ plain }) => plain.good)).toFixed(digits) : `${mean(gain) >= 0 ? '+' : ''}${meanPm(gain, digits)}`,
          mean(pairs.map(({ bought }) => bought.scrap)).toFixed(0),
          b === 0 ? '' : `${mean(more) >= 0 ? '+' : ''}${meanPm(more, 0)}`,
          b === 0 ? '' : `${((mean(more) / price) * 100).toFixed(0)}`,
        ]);
      }).join('\n'),
  );
}

const SHOPPERS: readonly Shopper[] = [
  { name: 'weak', skill: 0.5, expertBuild: false },
  { name: 'learner', skill: 0.8, expertBuild: false },
  { name: 'average', skill: 1, expertBuild: false },
  { name: 'expert', skill: 2, expertBuild: false },
  { name: 'learner *', skill: 0.8, expertBuild: true },
  { name: 'expert *', skill: 2, expertBuild: true },
];
const STORE_STAGES = [6, 7, 8, 9, 10];
const wonShare = (run: PlayedRun): number => Number(run.result.won) * 100;
const endlessMetres = (run: PlayedRun): number => run.result.distance;

// Powers.

/** Nothing but the power under test: crates only bring boosts. */
const alone = (id: PowerId | null, level: number, car: CarId): PlayOptions => ({
  car,
  unlocked: [],
  slots: 1,
  ...(id === null ? {} : { powers: new Map([[id, level]]) }),
});

const ALONE_LEVELS = [2, 3];
const ALONE_WIDTHS = [-14, 7, 7, 7, 7, 7, 7];
const ALONE_HEADER = columns(ALONE_WIDTHS, ['power', 'score 2', 'lines', 'share', 'score 3', 'lines', 'share']);

/** What one power adds to sprints with no other: the same seeds with and without it. */
function aloneRow(id: PowerId, seeds: number): Row {
  const play = (i: number, level: number | null): PlayedRun => playRun(1 + i, alone(level === null ? null : id, level ?? 1, 'rustbucket'));
  return row(seeds, (i) => [play(i, null), ...ALONE_LEVELS.map((level) => play(i, level))], (all) => {
    const without = summaryOf(all.map((runs) => runs[0]!));
    return columns(ALONE_WIDTHS, [
      POWERS[id].displayName,
      ...ALONE_LEVELS.flatMap((_, l) => {
        const withIt = summaryOf(all.map((runs) => runs[l + 1]!));
        return [`${signed((withIt.score / without.score - 1) * 100)}%`, signed(withIt.lines - without.lines, 1), pct(mean(withIt.runs.map((r) => shareOf(r, id))))];
      }),
    ]);
  });
}

/** A late one, a middling one, and a car each: a pick should pay in both. */
const PICK_AT: readonly (readonly [number, CarId])[] = [[6, 'mule'], [7, 'longhorn'], [9, 'rustbucket'], [10, 'nomad']];
const PICK_WIDTHS = [-14, ...PICK_AT.map(() => 15), 9, 6];
const PICK_HEADER = columns(PICK_WIDTHS, ['power', ...PICK_AT.map(([stage, car]) => `${stage} ${car}`), 'all', 'share']);

/** Win rate, in points, that starting with a power at level 2 is worth in full campaign runs with normal drafts. */
function pickRow(id: PowerId, seeds: number): Row {
  const play = (stage: number, car: CarId, i: number, powers: ReadonlyMap<PowerId, number>): PlayedRun =>
    playRun(1 + stage * 1000 + i, { mode: stageMode(stage), bot: AVERAGE, ...loadoutFor(stage), unlocked: ALL_POWER_IDS, car, powers });
  const fits = (car: CarId): boolean => !POWERS[id].needsSquad || getCar(car).rule.kind !== 'cells';
  return row(
    seeds,
    (i) => PICK_AT.map(([stage, car]) => {
      if (!fits(car)) return null;
      // Against another start of the same worth, so that this is not just about having one more.
      const other = ALL_POWER_IDS.filter((p) => p !== id && (!POWERS[p].needsSquad || getCar(car).rule.kind !== 'cells'));
      const withIt = play(stage, car, i, new Map([[id, 2]]));
      const without = play(stage, car, i, new Map([[other[(i * 7 + stage) % other.length]!, 2]]));
      return { gain: Number(withIt.result.won) - Number(without.result.won), share: shareOf(withIt, id) };
    }),
    (all) => {
      const at = PICK_AT.map((_, p) => all.flatMap((cells) => (cells[p] === null ? [] : [cells[p]!])));
      const flat = at.flat();
      return columns(PICK_WIDTHS, [
        POWERS[id].displayName,
        ...at.map((cells) => (cells.length === 0 ? '-' : signed(mean(cells.map(({ gain }) => gain)) * 100))),
        `${signed(mean(flat.map(({ gain }) => gain)) * 100)}±${Math.round(shareError(0.5, flat.length) * 141)}`,
        pct(mean(flat.map(({ share }) => share))),
      ]);
    },
  );
}

const DRAFTED_WIDTHS = [-14, 5, 7, 6, 6];
const DRAFTED_HEADER = columns(DRAFTED_WIDTHS, ['power', 'runs', 'score', 'share', '90th']);

/** Real drafts with every car: who owned what, and how much of the damage it did for them. */
function draftedRow(mode: ModeConfig, bot: BotName, seeds: number): Row {
  return row(seeds, (i) => ALL_CAR_IDS.map((car, c) => playRun(1 + i + c * 1000, { car, mode, bot })), (all) =>
    ALL_POWER_IDS.map((id) => {
      const shares: number[] = [];
      const scores: number[] = [];
      ALL_CAR_IDS.forEach((_, c) => {
        const runs = all.map((cars) => cars[c]!);
        const score = mean(runs.map((run) => run.result.score));
        for (const run of runs.filter(({ powers }) => powers.includes(id))) {
          shares.push(shareOf(run, id));
          scores.push(run.result.score / score - 1);
        }
      });
      return columns(DRAFTED_WIDTHS, [POWERS[id].displayName, String(shares.length), `${signed(mean(scores) * 100)}%`, pct(mean(shares)), pct(quantile(shares, 0.9))]);
    }).join('\n'));
}

// Pacing.

const PACING_WIDTHS = [-18, 7, 9, 8, 9, 8, 7, 8, 5];
const PACING_HEADER = columns(PACING_WIDTHS, ['mode', 'first', 'longest', 'at', 'on road', 'at', 'quiet', 'crowded', 'most']);

function pacingRow(name: string, options: PlayOptions, seeds: number): Row {
  const play = (i: number): Pacing => {
    const { watch, result } = watchPacing();
    playRun(1 + i, { bot: AVERAGE, godMode: true, ...options, onStep: watch });
    return result();
  };
  return row(seeds, play, (all) => {
    const median = (read: (p: Pacing) => number): number => quantile(all.map(read), 0.5);
    const one = (ms: number): string => (ms / 1000).toFixed(1);
    return columns(PACING_WIDTHS, [
      name,
      one(median((p) => p.firstMs)),
      one(median((p) => p.longest.ms)),
      one(median((p) => p.longest.atMs)),
      one(median((p) => p.longestOnRoad.ms)),
      one(median((p) => p.longestOnRoad.atMs)),
      pct(mean(all.map((p) => p.quietShare))),
      pct(mean(all.map((p) => p.crowdedShare))),
      String(Math.max(...all.map((p) => p.most))),
    ]);
  });
}

/** `scale` 1 is the quick default; bigger plays that many times more runs, and adds the slow sections from 3 on. */
export function balanceSections(scale: number): Section[] {
  const runs = (n: number): number => Math.max(2, Math.round(n * scale));
  const stages = STAGES.map(({ number }) => number);
  const { powers: afterFive } = unlockedBefore(6);
  return [
    {
      title: `Bots, sprint, ${runs(60)} seeds (a/b/c = 10th percentile/median/90th everywhere, ±95%)`,
      header: SPRINT_HEADER,
      rows: ALL_BOTS.map((bot) => sprintRow('rustbucket', bot, runs(60))),
    },
    { title: `Cars, sprint, ${runs(60)} seeds`, header: SPRINT_HEADER, rows: (['sensible', 'average'] as const).flatMap((bot) => ALL_CAR_IDS.map((car) => sprintRow(car, bot, runs(60)))) },
    {
      title: `Choices, average player, ${runs(24)} seeds: gates (side taken promised more at first sight; adds still rising on arrival, and by how much; reds turned green), crates, packs (share of raiders met), damage`,
      header: CHOICES_HEADER,
      rows: roads().map(({ name, options }) => choicesRow(name, options, runs(24))),
    },
    {
      title: `Dodger: someone who does nothing but dodge, ${runs(12)} seeds: packs avoided, share of raiders met all the same, better gate taken`,
      header: DODGER_HEADER,
      // Nothing would ever end an endless run on which hits cost no health.
      rows: roads().filter(({ options }) => options.mode !== ENDLESS).map(({ name, options }) => dodgerRow(name, options, runs(12))),
    },
    {
      title: `Thinking at gates, average player, ${runs(48)} seeds: weighing both sides against always taking the bigger number (% of stages won; points; metres)`,
      header: THINKING_HEADER,
      rows: roads().filter((_, i) => i === 0 || i > 3).map(({ name, options }) => thinkingRow(name, options, runs(48))),
    },
    {
      title: `Campaign stage by stage, average player with the newest car, powers and upgrades of the time, ${runs(30)} seeds`,
      header: STAGE_HEADER,
      rows: stages.map((n) => stageRow(n, {}, runs(30))),
    },
    {
      title: `Cars, campaign: share of runs won by the average player, ${runs(16)} seeds`,
      header: CARS_HEADER,
      rows: stages.slice(2).map((n) => carsRow(n, runs(16))),
    },
    {
      title: `Career: the whole campaign on what it pays, ${runs(16)} players (tries at that stage, minutes and scrap so far)`,
      header: CAREER_HEADER,
      rows: PLAYERS.map((career) => careerRow(career, runs(16))),
    },
    {
      title: `People: careers of other players, ${runs(12)} each (stuck = ${MOST_TRIES} tries at some stage)`,
      header: TRIES_HEADER,
      rows: [...PLAYERS, ...OTHER_PLAYERS].map((career) => triesRow(career, runs(12))),
      deep: true,
    },
    {
      title: `Endless, ${runs(16)} seeds (first two with what stage 5 leaves you, last one with a finished campaign's upgrades)`,
      header: ENDLESS_HEADER,
      rows: [
        endlessRow('learner', { skill: 0.8 }, 'mule', runs(16), afterFive, typicalPlayer(6).upgrades),
        endlessRow('average', AVERAGE, 'mule', runs(16), afterFive, typicalPlayer(6).upgrades),
        ...ALL_CAR_IDS.map((car) => endlessRow('average', AVERAGE, car, runs(16), ALL_POWER_IDS)),
        endlessRow('expert', { skill: 2 }, 'longhorn', runs(16), ALL_POWER_IDS, typicalPlayer(11).upgrades),
      ],
    },
    {
      title: `Store, campaign: % of stages won with and without what it sells, by people after a build of their own (* the strongest powers there are), ${runs(6)} seeds a stage (scrap a run, and how much of each 100 paid comes back)`,
      header: storeHeader(STORE_STAGES.map(String), 'points'),
      rows: SHOPPERS.map((who) => storeRow(who, STORE_STAGES, (stage) => ({ mode: stageMode(stage), ...loadoutFor(stage) }), wonShare, runs(6))),
      deep: true,
    },
    {
      title: `Store, endless: metres with and without, as soon as it opens and with everything the campaign gives, ${runs(12)} seeds each`,
      header: storeHeader(['early', 'late'], 'metres'),
      rows: SHOPPERS.map((who) => storeRow(who, [6, 11], (stage) => ({ mode: ENDLESS, ...loadoutFor(stage) }), endlessMetres, runs(12))),
      deep: true,
    },
    {
      title: `Powers, sprint, Rustbucket: what one alone at level 2 and 3 adds over ${runs(12)} seeds (score, lines, share of damage)`,
      header: ALONE_HEADER,
      rows: ALL_POWER_IDS.map((id) => aloneRow(id, runs(12))),
    },
    {
      title: `Powers as a pick, campaign: points of runs won against another power in its place, ${runs(12)} seeds a stage`,
      header: PICK_HEADER,
      rows: ALL_POWER_IDS.map((id) => pickRow(id, runs(12))),
      deep: true,
    },
    {
      title: `Powers as drafted, all cars, sprint, ${runs(40)} seeds each (score against the car's average, share of damage)`,
      header: DRAFTED_HEADER,
      rows: [draftedRow(SPRINT, 'average', runs(40))],
    },
    {
      title: `Powers as drafted, all cars, endless, ${runs(10)} seeds each`,
      header: DRAFTED_HEADER,
      rows: [draftedRow(ENDLESS, 'average', runs(10))],
      deep: true,
    },
    {
      title: `Pacing, ${runs(6)} seeds (seconds without anything to decide: longest, longest away from bosses; share of the time with nothing or with 5 and more things at once)`,
      header: PACING_HEADER,
      rows: [
        pacingRow('sprint', {}, runs(6)),
        ...stages.map((n) => pacingRow(`${n} ${getStage(n).name}`, { mode: stageMode(n), ...loadoutFor(n) }, runs(6))),
      ],
    },
  ];
}
