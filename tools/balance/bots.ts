import { PACK, RAMMER } from '../../src/sim/content/combat';
import { ROAD_HALF_WIDTH } from '../../src/sim/geometry';
import { Rng } from '../../src/sim/rng';
import type { GatePair, GateSide } from '../../src/sim/run/Gates';
import { applyGate } from '../../src/sim/run/gateMath';
import type { Run } from '../../src/sim/run/Run';

/**
 * Bots only use what is on screen (everything in the run's lists has already come into sight) and
 * only act through `targetX` and `choose`, like a player.
 */
export interface Bot {
  /** Where to go now. Asked a few times a second. */
  steer(run: Run): number;
  pickCard(run: Run): number;
}

export type BotName = 'random' | 'greedy' | 'sensible' | 'pacifist';

const GATE_X = 150;
const CAR_DPS = 87;

const sideX = (side: GateSide): number => (side === 'left' ? -GATE_X : GATE_X);
const nextGates = (run: Run): GatePair | undefined => run.gates.list.find((g) => g.taken === null);

function secondsAway(run: Run, z: number): number {
  return z / run.mode.roadSpeed;
}

function squadAfter(run: Run, pair: GatePair, side: GateSide): number {
  return applyGate(run.gates.valueOf(pair[side]), run.squad.count);
}

/** Picks a side per gate pair and a card, both by coin toss. */
function randomBot(rng: Rng): Bot {
  let decidedFor = 0;
  let x = 0;
  return {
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
    steer(run) {
      const threats = [...run.packs.list, ...run.crates.list, ...run.rammers.list].filter(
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

/** Weighs what its shots are worth on the pack, the crate and the gate, then commits in time. */
function sensibleBot(rng: Rng): Bot {
  const gunDps = (run: Run): number => {
    const barrels = run.powers.tier('extra_barrel')?.barrels ?? 0;
    return CAR_DPS * (1 + barrels / 2) + run.squad.count * 2.2;
  };

  /** Soldiers gained by going for this gate, including what shots can still add. */
  const gateWorth = (run: Run, pair: GatePair, side: GateSide): number => {
    const panel = pair[side];
    let worth = squadAfter(run, pair, side) - run.squad.count;
    if (panel.base.op === 'add' && run.gates.stopsBullets(panel)) {
      const seconds = Math.max(0, secondsAway(run, pair.z) - 0.4) * 0.6;
      const rate = run.powers.tier('gate_jammer')?.rate ?? 1;
      const points = (gunDps(run) * rate * seconds) / panel.costPerPoint;
      worth += Math.min(points, panel.cap - panel.base.amount);
    }
    const guard = run.packs.list.find((p) => p.z > 0 && Math.sign(p.x) === Math.sign(sideX(side)));
    if (guard !== undefined && guard.z < pair.z + 100) {
      const shotDown = (gunDps(run) * Math.max(0, secondsAway(run, guard.z) - 0.6)) / PACK.health;
      worth -= Math.max(0, guard.count - shotDown) * 0.6;
    }
    return worth;
  };

  const dodge = (run: Run, x: number): number => {
    const rammer = run.rammers.list.find((r) => r.z > 0 && !r.hasHit);
    if (rammer === undefined) return x;
    const killable = rammer.health < gunDps(run) * (rammer.warnMs / 1000 + 0.5);
    if (killable && rammer.warnMs > 0) return rammer.x;
    const clear = RAMMER.halfWidth + run.squad.radius;
    if (Math.abs(x - rammer.x) >= clear) return x;
    const left = rammer.x - clear;
    const right = rammer.x + clear;
    const reach = ROAD_HALF_WIDTH - 40;
    if (left < -reach) return right;
    if (right > reach) return left;
    return Math.abs(left - x) < Math.abs(right - x) ? left : right;
  };

  return {
    steer(run) {
      const pair = nextGates(run);
      const side: GateSide =
        pair === undefined || gateWorth(run, pair, 'left') >= gateWorth(run, pair, 'right')
          ? 'left'
          : 'right';
      if (pair !== undefined && secondsAway(run, pair.z) < COMMIT_SECONDS) return sideX(side);

      const dps = gunDps(run);
      const crate = run.crates.list.find((c) => c.z > 60);
      if (crate !== undefined) {
        const left = secondsAway(run, crate.z) - 0.4;
        const gateFirst = pair !== undefined && pair.z < crate.z;
        if (!gateFirst && crate.health / dps < left + 0.3) return crate.x;
        // Can't finish it: get out of its way, but only once it is close.
        if (left < 0.9 && !gateFirst) return -crate.x;
      }
      const threat = run.packs.list.find((p) => p.z > 60 && p.z < 800);
      const threatRate = threat !== undefined ? 1 / PACK.health : 0;
      const gateRate =
        pair !== undefined && run.gates.stopsBullets(pair[side])
          ? (run.powers.tier('gate_jammer')?.rate ?? 1) / pair[side].costPerPoint
          : 0;
      if (threat !== undefined && threatRate > gateRate) return dodge(run, threat.x);
      if (pair !== undefined) return dodge(run, sideX(side));
      return dodge(run, run.car.x);
    },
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
  sensible: sensibleBot,
  pacifist: pacifistBot,
};

export const ALL_BOTS = Object.keys(BOTS) as readonly BotName[];

export function createBot(name: BotName, seed: number): Bot {
  return BOTS[name](new Rng(seed + 77));
}
