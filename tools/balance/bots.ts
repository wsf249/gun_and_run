import { CRATE, RAMMER } from '../../src/sim/content/combat';
import { CAR_HALF_LENGTH, ROAD_HALF_WIDTH, SIGHT, clamp } from '../../src/sim/geometry';
import { Rng } from '../../src/sim/rng';
import type { PowerId } from '../../src/sim/content/powers';
import { FLAWLESS, habitsOf, type Habits, type Limits, type Person } from './people';
import { gunDps, leftOver, secondsAway, shareMet } from './raiders';
import { bossSpot, dangersIn, safest, vehicleSpot } from './senses';
import type { Crate } from '../../src/sim/run/Crates';
import { pointCost, type GatePair, type GateSide } from '../../src/sim/run/Gates';
import { applyGate, type GateValue } from '../../src/sim/run/gateMath';
import type { Pack } from '../../src/sim/run/Packs';
import type { Run } from '../../src/sim/run/Run';

/**
 * Bots only use what is on screen (everything in the run's lists has already come into sight) and
 * only act through `targetX` and `choose`, like a player.
 */
export interface Bot {
  readonly limits: Limits;
  /** Where to go now. Asked a few times a second. */
  steer(run: Run): number;
  pickCard(run: Run): number;
  /** Whether it would rather see other cards. Nobody does unless they are after something. */
  rerolls?(run: Run): boolean;
}

/**
 * `sensible` plays flawlessly and only compares cars and powers; `average` and `newcomer`
 * stand for people, and `dodger` does nothing but run away from raiders, as well as a person can.
 */
export type BotName = 'random' | 'greedy' | 'pacifist' | 'dodger' | 'sensible' | 'average' | 'newcomer';

const QUICK = FLAWLESS.limits;

const GATE_X = 150;

const sideX = (side: GateSide): number => (side === 'left' ? -GATE_X : GATE_X);
/** Well inside the gate, wherever the line between the two will be. */
const gateX = (pair: GatePair, side: GateSide): number =>
  pair.slide === null ? sideX(side) : clamp(pair.x + sideX(side), -290, 290);
const nextGates = (run: Run): GatePair | undefined => run.gates.list.find((g) => g.taken === null);

/** For the Nomad this is cells, which are worth as much to it as soldiers are to the others. */
function squadAfter(run: Run, pair: GatePair, side: GateSide): number {
  return applyGate(run.gates.valueOf(pair[side]), run.squad.count);
}

/** The first pack within these distances that still wants something from you. */
const ahead = (run: Run, from: number, to = Infinity): Pack | undefined =>
  run.packs.list.find((p) => p.stance !== 'passing' && p.z > from && p.z < to);

/** How good a gate looks to someone who only looks at the number. */
const faceValue = (value: GateValue): number => (value.op === 'add' ? value.amount : value.op === 'times' ? 100 * value.factor : -value.by);

/** How far from a target's middle the car must stay so that nothing touches. */
function clearance(run: Run, halfWidth: number): number {
  return halfWidth + Math.max(run.car.halfWidth, run.squad.radius * 0.85) + 14;
}

/** Picks a side per gate pair and a card, both by coin toss. */
function randomBot(rng: Rng): Bot {
  let decidedFor = 0;
  let x = 0;
  return {
    limits: QUICK,
    steer(run) {
      const pair = nextGates(run);
      if (pair !== undefined && pair.id !== decidedFor) {
        decidedFor = pair.id;
        x = rng.float(-ROAD_HALF_WIDTH, ROAD_HALF_WIDTH);
      }
      return x;
    },
    pickCard: (run) => rng.int(0, run.cards!.length - 1),
  };
}

/** Stands in front of whichever gate shows the better number right now, whatever is in the way. */
function greedyBot(rng: Rng): Bot {
  return {
    limits: QUICK,
    steer(run) {
      const pair = nextGates(run);
      if (pair === undefined) return run.car.x;
      const better = squadAfter(run, pair, 'left') >= squadAfter(run, pair, 'right');
      return sideX(better ? 'left' : 'right');
    },
    pickCard: (run) => rng.int(0, run.cards!.length - 1),
  };
}

/** Keeps as far from raiders, crates and vehicles as the road allows, and takes the gate there. */
function pacifistBot(rng: Rng): Bot {
  const spots = [-260, -150, 0, 150, 260];
  return {
    limits: QUICK,
    steer(run) {
      const vehicles = [...run.rammers.list, ...run.shieldTrucks.list, ...run.chainPairs.list, ...run.hazards.list];
      const threats = [...run.packs.list, ...run.crates.list, ...vehicles].filter(
        (t) => t.z > -60 && t.z < 700,
      );
      if (threats.length === 0) return run.car.x;
      const danger = (x: number): number =>
        threats.reduce((sum, t) => sum + (1000 - t.z) / (40 + Math.abs(t.x - x)), 0);
      return spots.reduce((a, b) => (danger(b) < danger(a) ? b : a));
    },
    pickCard: (run) => rng.int(0, run.cards!.length - 1),
  };
}

/** How far to the side the dodger waits, and how close it lets raiders come before it crosses over. */
const LURE_X = 300;
const CROSS_Z = 330;

/** Lures every pack to one side, swerves to the other at the last moment, then takes the better gate if it can. */
function dodgerBot(rng: Rng): Bot {
  const ways = new Map<number, number>();
  return {
    limits: { ...habitsOf({ skill: 1 }).limits, aimError: 0 },
    steer(run) {
      const boss = bossSpot(run, true, () => 0);
      if (boss !== null) return boss;
      const pack = run.packs.list.filter((p) => p.stance === 'coming' && p.z > -60 && p.z < 700).sort((a, b) => a.z - b.z)[0];
      if (pack === undefined) {
        const pair = nextGates(run);
        return pair === undefined ? run.car.x : gateX(pair, squadAfter(run, pair, 'left') > squadAfter(run, pair, 'right') ? 'left' : 'right');
      }
      if (pack.z > CROSS_Z && !ways.has(pack.id)) return pack.x > 0 ? LURE_X : -LURE_X;
      if (!ways.has(pack.id)) ways.set(pack.id, pack.x > 0 ? -LURE_X : LURE_X);
      return ways.get(pack.id)!;
    },
    pickCard: (run) => rng.int(0, run.cards!.length - 1),
  };
}

const COMMIT_SECONDS = 0.75;
/** A swerve is best begun once raiders are this close, and takes the car this far aside. */
const SWERVE_Z = 420;
const FLEE_X = 285;
/** Time it takes to come back to the other gate afterwards. */
const BACK_SECONDS = 0.8;
/** Fewer soldiers than this aren't worth the trouble. */
const WORTH_FLEEING = 3;
/** What a power is worth, in soldiers, to someone who has to choose. */
const CRATE_WORTH = 10;
/** The Mule needs longer to get anywhere. */
const commitSeconds = (run: Run): number => Math.max(COMMIT_SECONDS, 700 / run.car.definition.steerSpeed);
/** How long the Longhorn stays put before a merely better idea moves it. */
const HOLD_MS = 1300;

/** Weighs what its shots are worth on the pack, the crate and the gate, then commits in time. */
function sensibleBot(rng: Rng, habits: Habits): Bot {
  const noticed = new Map<number, boolean>();
  const sees = (id: number): boolean => {
    if (habits.misses === 0) return true;
    if (!noticed.has(id)) noticed.set(id, !rng.chance(habits.misses));
    return noticed.get(id)!;
  };
  const carelessAt = new Map<number, boolean>();
  const careless = (id: number): boolean => {
    if (habits.careless === 0) return false;
    if (!carelessAt.has(id)) carelessAt.set(id, rng.chance(habits.careless));
    return carelessAt.get(id)!;
  };
  const nimbleAt = new Map<number, boolean>();
  /** Whether it thinks of dodging this pack at all. */
  const nimble = (id: number): boolean => {
    if (!nimbleAt.has(id)) nimbleAt.set(id, rng.chance(habits.dodges));
    return nimbleAt.get(id)!;
  };

  /** Soldiers that `side` gives, with what `seconds` of shooting add to it. */
  const gateGain = (run: Run, pair: GatePair, side: GateSide, seconds: number): number => {
    const panel = pair[side];
    const gain = squadAfter(run, pair, side) - run.squad.count;
    if (panel.base.op !== 'add' || !run.gates.stopsBullets(panel) || seconds <= 0) return gain;
    let left = gunDps(run) * (run.powers.tier('gate_jammer')?.rate ?? 1) * seconds + panel.banked;
    let points = 0;
    for (let cost = pointCost(panel, panel.base.amount); left >= cost; cost = pointCost(panel, panel.base.amount + points)) {
      left -= cost;
      points += 1;
    }
    return gain + points;
  };

  /** The same less what the raiders in front of it cost, for someone who goes there now. */
  const gateWorth = (run: Run, pair: GatePair, side: GateSide): number => {
    const reach = Math.min(pair.z, run.car.definition.gun.range);
    const worth = gateGain(run, pair, side, Math.max(0, secondsAway(run, reach) - 0.4) * 0.6);
    const guard = ahead(run, 0);
    if (guard === undefined || guard.z > pair.z + 100) return worth;
    return worth - leftOver(run, guard) * shareMet(run, guard, gateX(pair, side), habits.limits) * 0.6;
  };

  const worthOf = habits.countsOnly ? (run: Run, pair: GatePair, side: GateSide): number => faceValue(run.gates.valueOf(pair[side])) : gateWorth;

  /** Where it runs from the pack it has made up its mind about. */
  let flight: { readonly id: number; readonly x: number } | null = null;
  /** Steps out of a pack's way if the soldiers that saves are worth more than what is given up for it. */
  const flee = (run: Run, side: GateSide | null, giveUp: number): number | null => {
    const pack = ahead(run, -40);
    if (pack === undefined) return null;
    if (flight?.id === pack.id) return flight.x;
    if (pack.z > SWERVE_Z || pack.z < 120 || !nimble(pack.id)) return null;
    const coming = leftOver(run, pack);
    const pair = nextGates(run);
    // Too little time between the pack and the gate to come back.
    const stuck = pair !== undefined && secondsAway(run, pair.z) - secondsAway(run, pack.z) < BACK_SECONDS;
    const stay = shareMet(run, pack, run.car.x, habits.limits);
    let best: { x: number; gain: number } | null = null;
    for (const x of [-FLEE_X, FLEE_X]) {
      const saved = coming * (stay - shareMet(run, pack, x, habits.limits));
      const there: GateSide = x < 0 ? 'left' : 'right';
      const lost = pair !== undefined && side !== null && stuck && there !== side ? gateGain(run, pair, side, 1) - gateGain(run, pair, there, 0) : 0;
      const gain = saved - lost - giveUp;
      if (gain > (best?.gain ?? WORTH_FLEEING)) best = { x, gain };
    }
    if (best === null) return null;
    flight = { id: pack.id, x: best.x };
    return best.x;
  };

  /** Soldiers given up for a crate: shots that `side` doesn't get, and the gate itself where there is no way back. */
  const crateCost = (run: Run, pair: GatePair, side: GateSide, crate: Crate): number => {
    const seconds = Math.max(0, secondsAway(run, Math.min(pair.z, run.car.definition.gun.range)) - 0.4) * 0.8;
    const there: GateSide = crate.x < pair.x ? 'left' : 'right';
    const stays = there !== side && Math.abs(crate.x) > CRATE.halfWidth && secondsAway(run, pair.z - crate.z) < commitSeconds(run);
    const spare = Math.max(0, seconds - crate.health / gunDps(run));
    return gateGain(run, pair, side, seconds) - gateGain(run, pair, stays ? there : side, spare);
  };

  const reach = ROAD_HALF_WIDTH - 40;
  /** The nearer way round something, if there is room. */
  const around = (x: number, from: number, clear: number): number => {
    if (Math.abs(x - from) >= clear) return x;
    const [left, right] = [from - clear, from + clear];
    if (left < -reach) return right;
    if (right > reach) return left;
    return Math.abs(left - x) < Math.abs(right - x) ? left : right;
  };

  const dodge = (run: Run, x: number): number => {
    const rammer = run.rammers.list.find((r) => r.z > 0 && !r.hasHit);
    if (rammer === undefined || !sees(rammer.id)) return x;
    const killable = rammer.health < gunDps(run) * (rammer.warnMs / 1000 + 0.5);
    if (killable && rammer.warnMs > 0) return rammer.x;
    return around(x, rammer.x, clearance(run, RAMMER.halfWidth));
  };

  /** Where it wants to be, and whether waiting would cost something. */
  const plan = (run: Run): { x: number; urgent: boolean } => {
    const pair = nextGates(run);
    let side: GateSide = pair === undefined || worthOf(run, pair, 'left') >= worthOf(run, pair, 'right') ? 'left' : 'right';
    if (pair !== undefined && careless(pair.id)) side = run.car.x < pair.x ? 'left' : 'right';
    if (pair !== undefined && secondsAway(run, pair.z) < commitSeconds(run)) return { x: gateX(pair, side), urgent: true };

    const dps = gunDps(run);
    const crate = run.crates.list.find((c) => c.z > 60);
    const fled = flee(run, pair === undefined ? null : side, crate !== undefined && crate.health < crate.maxHealth ? CRATE_WORTH : 0);
    if (fled !== null) return { x: fled, urgent: true };
    if (crate !== undefined) {
      const left = secondsAway(run, crate.z) - 0.4;
      const gateFirst = pair !== undefined && pair.z < crate.z;
      const worthIt = pair === undefined || crateCost(run, pair, side, crate) < CRATE_WORTH;
      if (!gateFirst && worthIt && crate.health / dps < left + 0.3) return { x: crate.x, urgent: false };
      // Can't finish it: get out of its way, but only once it is close.
      if (left < 0.9 && !gateFirst) return { x: around(run.car.x, crate.x, clearance(run, CRATE.halfWidth)), urgent: true };
    }
    const threat = ahead(run, 60, 800);
    if (threat !== undefined && !run.squad.onFoot && threat.z < 420 && leftOver(run, threat) > 14) {
      // Nobody stands between these raiders and the car.
      return { x: around(run.car.x, threat.x, clearance(run, 110)), urgent: true };
    }
    const vehicle = vehicleSpot(run);
    if (vehicle !== null && (threat === undefined || threat.z > 480)) return { x: vehicle, urgent: false };
    const threatRate = threat !== undefined ? 1 / threat.raiderHealth : 0;
    const gateRate =
      pair !== undefined && run.gates.stopsBullets(pair[side])
        ? (run.powers.tier('gate_jammer')?.rate ?? 1) / pair[side].costPerPoint
        : 0;
    if (threat !== undefined && threatRate > gateRate) return { x: dodge(run, threat.x), urgent: false };
    const x = dodge(run, pair !== undefined ? gateX(pair, side) : run.car.x);
    return { x, urgent: run.rammers.list.length > 0 };
  };

  /** The gap in the next line there is still time to aim for. */
  const chargeSpot = (run: Run): number | null => {
    const { finale } = run.mode;
    if (finale === null || nextGates(run) !== undefined) return null;
    const blind = CAR_HALF_LENGTH + (run.roadSpeed * habits.limits.delayMs) / 1000;
    const line = run.barricades.list.find((l) => l.z > blind && l.z < SIGHT);
    return line !== undefined && sees(line.id) ? line.weakX : null;
  };

  let held = { x: 0, sinceMs: 0 };
  let last = 0;
  const attentive = (look: () => number): number => {
    if (habits.lapses === 0 || !rng.chance(habits.lapses)) last = look();
    return last;
  };
  return {
    limits: habits.limits,
    steer: (run) => attentive(() => {
      const gap = chargeSpot(run);
      if (gap !== null) return gap;
      const spot = bossSpot(run, habits.knowsBosses, leftOver);
      const next = spot === null ? plan(run) : { x: spot, urgent: false };
      const { rule } = run.car.definition;
      let { x } = next;
      if (rule.kind === 'spin') {
        const small = Math.abs(next.x - held.x) < rule.lane;
        const early = run.timeMs - held.sinceMs < HOLD_MS;
        if (!small && (next.urgent || !early)) held = { x: next.x, sinceMs: run.timeMs };
        x = clamp(held.x, -reach, reach);
      }
      const dangers = dangersIn(run).filter(({ id }) => sees(id));
      return dangers.length === 0 ? x : safest(run, x, dangers);
    }),
    rerolls: (run) => habits.build !== null && wantedCard(run, habits.build) < 0,
    pickCard(run) {
      const cards = run.cards!;
      const wanted = wantedCard(run, habits.build ?? []);
      if (wanted >= 0) return wanted;
      const upgrade = cards.findIndex((c) => c.kind === 'power' && c.fromLevel > 0);
      return upgrade >= 0 && rng.chance(0.4) ? upgrade : rng.int(0, cards.length - 1);
    },
  };
}

/** The card that does most for a build, or -1. */
function wantedCard(run: Run, build: readonly PowerId[]): number {
  const cards = run.cards!;
  const best = build.find((id) => cards.some((card) => card.id === id));
  return best === undefined ? -1 : cards.findIndex((card) => card.id === best);
}

const BOTS: Record<BotName, (rng: Rng) => Bot> = {
  random: randomBot,
  greedy: greedyBot,
  pacifist: pacifistBot,
  dodger: dodgerBot,
  sensible: (rng) => sensibleBot(rng, FLAWLESS),
  average: (rng) => sensibleBot(rng, habitsOf({ skill: 1 })),
  newcomer: (rng) => sensibleBot(rng, habitsOf({ skill: 0 })),
};

export const ALL_BOTS = Object.keys(BOTS) as readonly BotName[];

export function createBot(who: BotName | Person, seed: number): Bot {
  const rng = new Rng(seed + 77);
  return typeof who === 'string' ? BOTS[who](rng) : sensibleBot(rng, habitsOf(who));
}
