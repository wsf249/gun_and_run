import { describe, expect, it } from 'vitest';
import { ALL_CAR_IDS } from '../../src/sim/content/cars';
import { ALL_BOSS_IDS } from '../../src/sim/content/enemies';
import { ALL_PATTERN_IDS, HARD_CRATES, deckOf, getPattern, threatsIn, type PatternId, type Threat } from '../../src/sim/content/patterns';
import { ALL_POWER_IDS, STARTER_POWERS } from '../../src/sim/content/powers';
import { scrapFor } from '../../src/sim/content/scrap';
import { LAST_STAGE, STAGES, STARTER_CAR, stageMode, threatsBy, unlockedBefore } from '../../src/sim/modes/campaign';
import { PREVIEWS, bossMode, bossStartMs, previewMode } from '../../src/sim/modes/debug';
import { ENDLESS } from '../../src/sim/modes/endless';
import { typicalPlayer } from '../../src/sim/modes/typical';
import type { BeatStream, ModeConfig } from '../../src/sim/modes/types';
import { SIM_STEP_MS } from '../../src/sim/FixedStep';
import { Rng } from '../../src/sim/rng';
import { DeckBag } from '../../src/sim/run/DeckBag';
import { applyGate, type GateValue } from '../../src/sim/run/gateMath';
import { Run } from '../../src/sim/run/Run';
import { playRun } from '../../tools/balance/play';
import { eventsOf, play } from '../helpers/runHelpers';

const unlocks = STAGES.flatMap((stage) => stage.unlocks);
const sorted = (ids: readonly string[]): string[] => [...ids].sort();

describe('the campaign table', () => {
  it('unlocks every car, power and mode exactly once, and something on every stage', () => {
    const of = (kind: string): string[] => unlocks.filter((u) => u.kind === kind).map((u) => u.id);
    expect(sorted([STARTER_CAR, ...of('car')])).toEqual(sorted(ALL_CAR_IDS));
    expect(sorted([...STARTER_POWERS, ...of('power')])).toEqual(sorted(ALL_POWER_IDS));
    expect(sorted(of('mode'))).toEqual(['endless', 'sprint']);
    expect(STAGES.every((stage) => stage.unlocks.length > 0)).toBe(true);
    expect(STAGES.map((stage) => stage.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('opens cars and modes on the stages the plan names', () => {
    const at = (id: string): number => STAGES.find((stage) => stage.unlocks.some((u) => u.id === id))!.number;
    expect(['skitter', 'mule', 'longhorn', 'nomad', 'sprint', 'endless'].map(at)).toEqual([2, 4, 6, 8, 1, 5]);
    expect(unlockedBefore(1)).toEqual({ cars: ['rustbucket'], powers: [...STARTER_POWERS], modes: ['campaign'], store: false });
    expect(unlockedBefore(LAST_STAGE + 1).powers).toHaveLength(ALL_POWER_IDS.length);
  });

  it('introduces every threat once, and never deals one before its stage', () => {
    const all = Object.keys(PREVIEWS) as Threat[];
    expect(sorted(threatsBy(LAST_STAGE))).toEqual(sorted(all));
    for (const { number, introduces } of STAGES) {
      const mode = stageMode(number);
      const known = threatsBy(number);
      const dealt = [...mode.beats.flatMap((beat) => beat.deck), ...mode.stream!.decks.flatMap((deck) => deck.patterns)];
      expect(dealt.flatMap((id) => threatsIn(getPattern(id))).every((threat) => known.includes(threat))).toBe(true);
      for (const { threat, pattern } of introduces) {
        expect(threatsIn(getPattern(pattern))).toEqual([threat]);
        // Later decks really use it.
        expect(mode.stream!.decks.at(-1)!.patterns.some((id) => threatsIn(getPattern(id)).includes(threat)), `${number}`).toBe(true);
      }
    }
  });

  it('ends every stage in an elite, the last one in The Overlord, and grows longer', () => {
    const ends = STAGES.map((stage) => stage.meetings.at(-1)!);
    expect(ends.at(-1)!.id).toBe('overlord');
    expect(ends.slice(0, -1).every((end) => end.id !== 'overlord')).toBe(true);
    const lengths = ends.map((end) => end.atMs);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    expect(new Set(STAGES.map((stage) => stage.look)).size).toBe(3);
  });
});

describe('the road', () => {
  it('never lies empty for long before an elite', () => {
    for (const { number, meetings } of STAGES.slice(1)) {
      for (let seed = 1; seed <= 4; seed++) {
        const run = new Run({ mode: stageMode(number), car: 'rustbucket', seed, godMode: true });
        let lastGate = 0;
        while (run.bosses.fight === null) {
          if (run.cards !== null) run.choose(0);
          if (eventsOf(play(run, 1), 'gatePassed').length > 0) lastGate = run.ctx.roadMs;
        }
        expect(meetings[0]!.atMs - lastGate, `stage ${number}, seed ${seed}`).toBeLessThan(5200);
      }
    }
  });
});

/** Plays a stage's road with one pattern over and over, from `atMs` on. */
function roadOf(stage: number, atMs: number, more: Partial<BeatStream>): ModeConfig {
  const mode = stageMode(stage);
  const stream = { ...mode.stream!, fromMs: atMs + 5000, firstCrateMs: Infinity, everyMs: [[0, 60_000]] as const, ...more };
  return { ...mode, beats: [], lessons: [], meetings: [], lengthMs: null, stream };
}

describe('gate pairs', () => {
  const pairsOf = (stage: number, squad: number, pattern: PatternId): (readonly [GateValue, GateValue])[] =>
    Array.from({ length: 25 }, (_, seed) => {
      const mode = roadOf(stage, 60_000, { decks: [{ fromMs: 0, patterns: [pattern] }] });
      const run = new Run({ mode, car: 'mule', seed, squad, startMs: 60_000 });
      while (run.gates.list.length === 0) play(run, 1);
      const [pair] = run.gates.list;
      return [pair!.left.base, pair!.right.base] as const;
    });

  it('two adds are never the same, and far closer from stage 3 on than in stage 1', () => {
    const shares = (stage: number): number[] =>
      pairsOf(stage, 25, 'opening').map((pair) => {
        const [low, high] = pair.map((value) => (value.op === 'add' ? value.amount : NaN)).sort((a, b) => a - b) as [number, number];
        expect(low).toBeLessThan(high);
        return low / high;
      });
    const mean = (all: number[]): number => all.reduce((a, b) => a + b) / all.length;
    expect(mean(shares(1))).toBeLessThan(0.5);
    expect(mean(shares(4))).toBeGreaterThan(0.65);
  });

  it('the squad decides between a multiplier and an add, and which multiplier comes', () => {
    const factors = (squad: number): Set<number> => new Set(pairsOf(5, squad, 'multiply').flatMap((pair) => pair.flatMap((value) => (value.op === 'times' ? [value.factor] : []))));
    expect([...factors(12)]).toEqual([2]);
    expect([...factors(24)]).toEqual([1.5]);
    expect([...factors(55)]).toEqual([]);
    const better = pairsOf(5, 24, 'multiply').map((pair) => pair.map((value) => applyGate(value, 24)) as [number, number]).filter(([a, b]) => a !== b);
    const times = pairsOf(5, 24, 'multiply').map((pair) => pair.findIndex(({ op }) => op === 'times'));
    const timesWins = better.filter((after, i) => after[times[i]!]! === Math.max(...after)).length;
    expect(timesWins).toBeGreaterThan(3);
    expect(timesWins).toBeLessThan(better.length - 3);
  });

  it('stage 1 has no multipliers, and stage 2 brings one to learn on', () => {
    for (let seed = 0; seed < 6; seed++) {
      const seen = new Set<string>();
      playRun(seed, { mode: stageMode(1), bot: 'average', onStep: (run) => run.gates.list.forEach(({ left, right }) => seen.add(left.base.op).add(right.base.op)) });
      expect([...seen]).toEqual(['add']);
      let lesson = false;
      playRun(seed, { mode: stageMode(2), bot: 'average', onStep: (run) => (lesson ||= run.timeMs < 4500 && run.gates.list.some(({ left, right }) => left.base.op === 'times' || right.base.op === 'times')) });
      expect(lesson).toBe(true);
    }
  });
});

describe('crates', () => {
  it.each(HARD_CRATES)('%s: whoever goes for it with the squad of the time gets it', (pattern) => {
    let broken = 0;
    const tries = [3, 5, 7, 8].flatMap((stage) => [35_000, 80_000].map((atMs) => [stage, atMs] as const));
    for (const [stage, atMs] of tries) {
      const { upgrades } = typicalPlayer(stage);
      const mode = roadOf(stage, atMs, { firstCrateMs: atMs + 4000, crateEveryMs: 60_000, crateDecks: [{ fromMs: 0, patterns: [pattern] }] });
      const run = new Run({ mode, car: 'rustbucket', seed: stage, startMs: atMs, upgrades });
      for (let i = 0; i < 900 && run.cards === null && run.result === null; i++) run.step(SIM_STEP_MS, { targetX: run.crates.list[0]?.x ?? run.car.x });
      if (run.cards !== null) broken += 1;
    }
    expect(broken).toBeGreaterThanOrEqual(tries.length - 1);
  });
});

describe('decks', () => {
  it('deal every card once before any comes again, never the same twice running', () => {
    const deck: PatternId[] = ['charge', 'headOn', 'pincer', 'bothRed'];
    for (let seed = 0; seed < 30; seed++) {
      const bag = new DeckBag(new Rng(seed));
      const dealt = Array.from({ length: 24 }, () => bag.draw(deck));
      for (let i = 0; i < 24; i += 4) expect(new Set(dealt.slice(i, i + 4)).size).toBe(4);
      expect(dealt.every((id, i) => id !== dealt[i - 1])).toBe(true);
    }
  });

  it('are chosen by difficulty and by what the player has met', () => {
    expect(deckOf([], 1, 1)).toEqual(['charge', 'guardedAdd', 'headOn']);
    expect(deckOf(['bomber'], 1, 3)).toContain('bomberAndPack');
    expect(deckOf(['bomber'], 1, 3)).not.toContain('bomberAndGap');
    expect(deckOf(threatsBy(LAST_STAGE), 1, 4).length).toBeGreaterThan(30);
    expect(ALL_PATTERN_IDS.filter((id) => threatsIn(getPattern(id)).length >= 2).length).toBeGreaterThan(5);
  });
});

describe('stage 1', () => {
  it('teaches one thing at a time: a choice, a gate to shoot, a crate, a pack', () => {
    const run = new Run({ mode: stageMode(1), car: 'rustbucket', seed: 4 });
    const events = play(run, 14_000, -150);
    const gates = eventsOf(events, 'gatePassed');
    expect(gates).toHaveLength(2);
    // The second pair is red on both sides, and standing in front of one is enough to turn it.
    expect(eventsOf(events, 'gateCharged').some((e) => e.turnedGood)).toBe(true);
    expect(gates[1]!.after).toBeGreaterThan(gates[1]!.before);
    expect(run.packs.list).toHaveLength(0);
    const crate = eventsOf([...events, ...play(run, 7000, 0)], 'crateBroken');
    expect(crate).toHaveLength(1);
    run.choose(0);
    const meeting = eventsOf(play(run, 10_000, 0), 'packBeaten');
    expect(meeting.length).toBeGreaterThan(0);
    expect(run.car.health).toBe(100);
  });
});

describe('endless', () => {
  it('brings an elite every minute of road, all four in turn, tougher each time', () => {
    const run = new Run({ mode: ENDLESS, car: 'rustbucket', seed: 2, godMode: true, powers: new Map([['executioner', 3]]) });
    const met: { id: string; atMs: number; health: number }[] = [];
    while (met.length < 5) {
      if (run.cards !== null) run.choose(0);
      const { fight } = run.bosses;
      if (fight?.phase === 'fighting' && run.bosses.list.length > 0) {
        run.combat.hit({ group: run.bosses, body: run.bosses.list[0]! }, 1e9, 'car');
      }
      for (const event of play(run, 1)) {
        if (event.type !== 'bossEntered') continue;
        met.push({ id: event.id, atMs: Math.round(run.ctx.roadMs / 1000), health: run.bosses.fight!.strength.health });
      }
    }
    expect(met.map((m) => m.id)).toEqual([...ALL_BOSS_IDS, 'plow']);
    expect(met.map((m) => m.atMs)).toEqual([60, 120, 180, 240, 300]);
    expect(met[4]!.health).toBeGreaterThan(met[0]!.health * 2);
  });

  it('gets harder without limit, and scores by distance', () => {
    const at = (startMs: number): Run => new Run({ mode: ENDLESS, car: 'rustbucket', seed: 2, startMs });
    const [now, later, latest] = [at(0), at(600_000), at(1_800_000)].map((run) => run.ctx);
    expect(now!.toughness).toBe(1);
    expect(later!.toughness).toBeGreaterThan(3);
    expect(latest!.toughness).toBeGreaterThan(later!.toughness * 5);
    expect(latest!.harm).toBeGreaterThan(later!.harm);
    const run = at(0);
    play(run, 4000);
    expect(run.score).toBe(Math.floor((4 * ENDLESS.roadSpeed) / 20));
  });
});

describe('results', () => {
  it('losing still pays, and winning a later stage pays more', () => {
    const mode = stageMode(1);
    const run = new Run({ mode, car: 'rustbucket', seed: 1 });
    play(run, 20_000);
    if (run.cards !== null) run.choose(0);
    run.car.damage(1e9);
    play(run, 100);
    expect(run.result).toMatchObject({ mode: 'campaign', stage: 1, won: false, reason: 'wrecked' });
    expect(run.result!.scrap).toBeGreaterThan(0);
    expect(run.result!.distance).toBeGreaterThan(150);
    const haul = { timeMs: 60_000, linesBroken: 0, stats: run.stats };
    const [lost, first, last] = [
      scrapFor({ ...haul, mode, won: false }),
      scrapFor({ ...haul, mode, won: true }),
      scrapFor({ ...haul, mode: stageMode(10), won: true }),
    ];
    expect(lost).toBeLessThan(first);
    expect(first).toBeLessThan(last);
    // Endless has no win to pay for.
    expect(scrapFor({ ...haul, mode: ENDLESS, won: false })).toBeGreaterThan(lost);
  });

  it('says how much of the boss was left', () => {
    const mode = bossMode('fangs', null);
    const run = new Run({ mode, car: 'rustbucket', seed: 1, startMs: bossStartMs(mode) });
    while (run.bosses.fight?.phase !== 'fighting') play(run, 1);
    run.combat.hit({ group: run.bosses, body: run.bosses.list[0]! }, 1e9, 'car');
    run.car.damage(1e9);
    play(run, 50);
    expect(run.result!.bossLeft).toBeCloseTo(0.5, 1);
  });
});

describe('debug modes', () => {
  it('open every boss at the strength of the stage asked for', () => {
    for (const id of ALL_BOSS_IDS) expect(bossMode(id, null).meetings.map((m) => m.id)).toEqual([id]);
    expect(bossMode('plow', stageMode(9)).stage).toBe(9);
    expect(bossMode('plow', stageMode(5)).stage).toBe(4);
  });

  it('bring any threat again and again', () => {
    for (const threat of Object.keys(PREVIEWS) as Threat[]) {
      const run = new Run({ mode: previewMode(threat, null), car: 'rustbucket', seed: 1, godMode: true });
      play(run, 40_000, 200);
      expect(run.result, threat).toBeNull();
      expect(eventsOf(play(run, 12_000, 200), 'gatePassed').length, threat).toBeGreaterThan(0);
    }
  });
});
