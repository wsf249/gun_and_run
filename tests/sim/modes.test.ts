import { describe, expect, it } from 'vitest';
import { ALL_CAR_IDS } from '../../src/sim/content/cars';
import { ALL_BOSS_IDS } from '../../src/sim/content/enemies';
import { ALL_PATTERN_IDS, deckOf, getPattern, threatsIn, type PatternId, type Threat } from '../../src/sim/content/patterns';
import { ALL_POWER_IDS, STARTER_POWERS } from '../../src/sim/content/powers';
import { scrapFor } from '../../src/sim/content/scrap';
import { NO_UPGRADES } from '../../src/sim/content/upgrades';
import { LAST_STAGE, STAGES, STARTER_CAR, stageMode, threatsBy, unlockedBefore } from '../../src/sim/modes/campaign';
import { PREVIEWS, bossMode, bossStartMs, previewMode } from '../../src/sim/modes/debug';
import { ENDLESS } from '../../src/sim/modes/endless';
import { Rng } from '../../src/sim/rng';
import { DeckBag } from '../../src/sim/run/DeckBag';
import { Run } from '../../src/sim/run/Run';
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
    expect(unlockedBefore(1)).toEqual({ cars: ['rustbucket'], powers: [...STARTER_POWERS], modes: ['campaign'] });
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
    const meeting = eventsOf(play(run, 9000, 0), 'packBeaten');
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

describe('garage upgrades', () => {
  it('change the car and the squad, and nothing else', () => {
    const upgrades = { weapon: 1.5, armor: 1.2, speed: 1.1, startSquad: 4, squadCap: 10 };
    const plain = new Run({ mode: stageMode(1), car: 'mule', seed: 1, upgrades: NO_UPGRADES });
    const better = new Run({ mode: stageMode(1), car: 'mule', seed: 1, upgrades });
    expect(better.car.maxHealth).toBe(plain.car.maxHealth * 1.2);
    expect(better.car.definition.steerSpeed).toBeCloseTo(plain.car.definition.steerSpeed * 1.1);
    expect(better.car.definition.gun.damage).toBeCloseTo(plain.car.definition.gun.damage * 1.5);
    expect([better.squad.count - plain.squad.count, better.squad.cap - plain.squad.cap]).toEqual([4, 10]);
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
