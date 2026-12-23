import { CRATE, CRIT_DAMAGE, RAMMER, SQUAD } from '../../src/sim/content/combat';
import { CAR_HALF_LENGTH, ROAD_HALF_WIDTH, SIGHT, clamp } from '../../src/sim/geometry';
import { Rng } from '../../src/sim/rng';
import { bossSpot, dangersIn, safest, vehicleSpot } from './senses';
import type { GatePair, GateSide } from '../../src/sim/run/Gates';
import { applyGate } from '../../src/sim/run/gateMath';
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
}

/** What a thumb and an eye can do. */
export interface Limits {
  /** From seeing something to moving. */
  readonly delayMs: number;
  /** Units a second across the road. */
  readonly thumbSpeed: number;
  /** Standard deviation of where the thumb ends up. */
  readonly aimError: number;
}

/** `sensible` plays flawlessly and only compares cars and powers; the last two stand for people. */
export type BotName = 'random' | 'greedy' | 'pacifist' | 'sensible' | 'average' | 'newcomer';

const QUICK: Limits = { delayMs: 0, thumbSpeed: 900, aimError: 0 };

const GATE_X = 150;

const sideX = (side: GateSide): number => (side === 'left' ? -GATE_X : GATE_X);
/** Well inside the gate, wherever the line between the two will be. */
const gateX = (pair: GatePair, side: GateSide): number =>
  pair.slide === null ? sideX(side) : clamp(pair.x + sideX(side), -290, 290);
const nextGates = (run: Run): GatePair | undefined => run.gates.list.find((g) => g.taken === null);

function secondsAway(run: Run, z: number): number {
  return z / run.mode.roadSpeed;
}

/** For the Nomad this is cells, which are worth as much to it as soldiers are to the others. */
function squadAfter(run: Run, pair: GatePair, side: GateSide): number {
  return applyGate(run.gates.valueOf(pair[side]), run.squad.count);
}

/** Damage a second into one target straight ahead. */
function gunDps(run: Run): number {
  const { gun } = run.car.definition;
  const extra = run.powers.tier('extra_barrel')?.damageShare ?? 0;
  const shots = gun.barrels * gun.volleysPerSecond * gun.damage * (1 + extra);
  const crits = 1 + gun.critChance * (CRIT_DAMAGE - 1);
  const car = shots * crits * ((1 + gun.farDamage) / 2) * run.rule.damage * Math.max(0.6, run.rule.fireRate);
  return car + run.squad.soldiers * SQUAD.damagePerSecondEach;
}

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

const COMMIT_SECONDS = 0.75;
/** The Mule needs longer to get anywhere. */
const commitSeconds = (run: Run): number => Math.max(COMMIT_SECONDS, 700 / run.car.definition.steerSpeed);
/** How long the Longhorn stays put before a merely better idea moves it. */
const HOLD_MS = 1300;

export interface Habits {
  readonly limits: Limits;
  /** Share of dangers it doesn't notice at all. */
  readonly misses: number;
  /** Share of gate pairs where it takes whichever side is nearer. */
  readonly careless: number;
  /** Chance at each look at the road that its mind is elsewhere and the thumb stays where it was. */
  readonly lapses: number;
  /** Goes for weak points rather than just the middle of whatever is big. */
  readonly knowsBosses: boolean;
}

const FLAWLESS: Habits = { limits: QUICK, misses: 0, careless: 0, lapses: 0, knowsBosses: true };
const AVERAGE: Habits = { limits: { delayMs: 280, thumbSpeed: 850, aimError: 16 }, misses: 0.14, careless: 0.08, lapses: 0.3, knowsBosses: true };
const NEWCOMER: Habits = { limits: { delayMs: 430, thumbSpeed: 650, aimError: 32 }, misses: 0.4, careless: 0.25, lapses: 0.55, knowsBosses: false };

/** Weighs what its shots are worth on the pack, the crate and the gate, then commits in time. */
function sensibleBot(rng: Rng, habits: Habits = FLAWLESS): Bot {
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
  /** Raiders still standing once a pack gets here. */
  const leftOver = (run: Run, pack: Pack): number => {
    const reach = Math.min(pack.z, run.car.definition.gun.range);
    const shotDown = (gunDps(run) * Math.max(0, secondsAway(run, reach) - 0.6)) / pack.raiderHealth;
    const left = Math.max(0, pack.count - shotDown);
    return left <= run.car.definition.crushes ? 0 : left;
  };

  /** Soldiers gained by going for this gate, including what shots can still add. */
  const gateWorth = (run: Run, pair: GatePair, side: GateSide): number => {
    const panel = pair[side];
    let worth = squadAfter(run, pair, side) - run.squad.count;
    if (panel.base.op === 'add' && run.gates.stopsBullets(panel)) {
      const reach = Math.min(pair.z, run.car.definition.gun.range);
      const seconds = Math.max(0, secondsAway(run, reach) - 0.4) * 0.6;
      const rate = run.powers.tier('gate_jammer')?.rate ?? 1;
      const points = (gunDps(run) * rate * seconds) / panel.costPerPoint;
      worth += Math.min(points, panel.cap - panel.base.amount);
    }
    const guard = run.packs.list.find((p) => p.z > 0 && Math.sign(p.x) === Math.sign(sideX(side)));
    if (guard !== undefined && guard.z < pair.z + 100) worth -= leftOver(run, guard) * 0.6;
    return worth;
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
    let side: GateSide =
      pair === undefined || gateWorth(run, pair, 'left') >= gateWorth(run, pair, 'right') ? 'left' : 'right';
    if (pair !== undefined && careless(pair.id)) side = run.car.x < pair.x ? 'left' : 'right';
    if (pair !== undefined && secondsAway(run, pair.z) < commitSeconds(run)) return { x: gateX(pair, side), urgent: true };

    const dps = gunDps(run);
    const crate = run.crates.list.find((c) => c.z > 60);
    if (crate !== undefined) {
      const left = secondsAway(run, crate.z) - 0.4;
      const gateFirst = pair !== undefined && pair.z < crate.z;
      if (!gateFirst && crate.health / dps < left + 0.3) return { x: crate.x, urgent: false };
      // Can't finish it: get out of its way, but only once it is close.
      if (left < 0.9 && !gateFirst) return { x: around(run.car.x, crate.x, clearance(run, CRATE.halfWidth)), urgent: true };
    }
    const threat = run.packs.list.find((p) => p.z > 60 && p.z < 800);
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
    pickCard(run) {
      const cards = run.cards!;
      const upgrade = cards.findIndex((c) => c.kind === 'power' && c.fromLevel > 0);
      return upgrade >= 0 && rng.chance(0.4) ? upgrade : rng.int(0, cards.length - 1);
    },
  };
}

const BOTS: Record<BotName, (rng: Rng) => Bot> = {
  random: randomBot,
  greedy: greedyBot,
  pacifist: pacifistBot,
  sensible: sensibleBot,
  average: (rng) => sensibleBot(rng, AVERAGE),
  newcomer: (rng) => sensibleBot(rng, NEWCOMER),
};

export const ALL_BOTS = Object.keys(BOTS) as readonly BotName[];

export function createBot(name: BotName, seed: number): Bot {
  return BOTS[name](new Rng(seed + 77));
}
