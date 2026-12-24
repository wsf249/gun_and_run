import { BOMB, CHAIN_PAIR, ENEMY_SHOT, HAZARDS, MINE_TRIGGER, SHIELD_TRUCK } from '../../src/sim/content/enemies';
import { ROAD_HALF_WIDTH } from '../../src/sim/geometry';
import type { Pack } from '../../src/sim/run/Packs';
import type { Run } from '../../src/sim/run/Run';

/** A strip of the car's row that will hurt whoever stands in it. */
export interface Danger {
  readonly id: number;
  readonly left: number;
  readonly right: number;
  readonly inMs: number;
  /** Roughly the soldiers it costs. */
  readonly cost: number;
}

/** Further off than this, nobody thinks about it yet. */
const AHEAD_MS = 2400;

/** Everything on the screen that is about to strike the car's row. */
export function dangersIn(run: Run): Danger[] {
  const found: Danger[] = [];
  const add = (id: number, x: number, halfWidth: number, inMs: number, cost: number): void => {
    if (inMs > -200 && inMs < AHEAD_MS) found.push({ id, left: x - halfWidth, right: x + halfWidth, inMs, cost });
  };
  const { roadSpeed } = run.mode;
  const rammers = new Set(run.rammers.list.map((rammer) => rammer.id));
  for (const lane of run.warnings.list) {
    // The older part of the brain already handles rammers.
    if (!rammers.has(lane.id)) add(lane.id, lane.x, lane.halfWidth, (1 - lane.progress) * 1000 + 250, 12);
  }
  for (const bomb of run.bombs.list) add(bomb.id, bomb.toX, BOMB.radius, bomb.leftMs, 9);
  for (const h of run.hazards.list) {
    const halfWidth = h.halfWidth + (h.what === 'mine' ? MINE_TRIGGER : 0);
    if (!h.hasHit) add(h.id, h.x, halfWidth, (h.z / (roadSpeed + h.speed)) * 1000, HAZARDS[h.what].soldiers * (h.what === 'barrier' ? 0.6 : 1));
  }
  for (const car of run.chainPairs.list) {
    const ms = (car.z / (roadSpeed + CHAIN_PAIR.speed)) * 1000;
    if (car.partner === null) add(car.id, car.x, CHAIN_PAIR.halfWidth, ms, 6);
  }
  for (const shot of run.enemyShots.list) {
    const ms = (shot.z / shot.speed) * 1000;
    // Any one bullet costs little, but where one lands more follow.
    add(-1, shot.x + (shot.vx * ms) / 1000, ENEMY_SHOT.halfWidth + 12, ms, 3);
  }
  return found;
}

/** The place near where it wants to be that costs least. */
export function safest(run: Run, wanted: number, dangers: readonly Danger[]): number {
  const reach = ROAD_HALF_WIDTH - run.car.halfWidth - 4;
  const body = Math.max(run.car.halfWidth, run.squad.radius * 0.85);
  const { steerSpeed } = run.car.definition;
  let [best, least] = [wanted, Infinity];
  for (let i = -8; i <= 8; i++) {
    const x = (i / 8) * reach;
    let cost = Math.abs(x - wanted) * 0.006 + Math.abs(x - run.car.x) * 0.004;
    for (const { left, right, inMs, cost: price } of dangers) {
      const overlap = Math.min(x + body, right) - Math.max(x - body, left);
      if (overlap <= 0) continue;
      const share = Math.min(1, overlap / Math.min(body * 2, right - left));
      cost += price * share * (inMs < 1500 ? 1 : 0.6);
      if (Math.max(left - x, x - right) < 0) cost += price * 0.5;
    }
    // Too far to make it in time.
    const soon = dangers.reduce((ms, danger) => Math.min(ms, danger.inMs), Infinity);
    if ((Math.abs(x - run.car.x) / steerSpeed) * 1000 > Math.max(300, soon + 500)) cost += 2;
    if (cost < least) [best, least] = [x, cost];
  }
  return best;
}

/** Where to stand to hurt a raider vehicle that stays ahead, or null if there is none. */
export function vehicleSpot(run: Run): number | null {
  const drums = run.drumTrucks.list.find((truck) => truck.z < 800 && truck.leftMs > 0);
  if (drums !== undefined) return drums.x;
  const shield = run.shieldTrucks.list.find((truck) => truck.z < 800 && truck.phase !== 'leaving' && !truck.hasHit);
  if (shield !== undefined && shield.phase === 'holding') {
    if (shield.plate <= 0) return shield.x;
    // Swing from side to side so that it has to turn.
    const half = Math.floor(run.timeMs / 1500) % 2 === 0 ? 1 : -1;
    return Math.max(-240, Math.min(240, shield.x + half * (SHIELD_TRUCK.slack + 60)));
  }
  const bomber = run.bombers.list.find((truck) => truck.z < 800 && truck.throwsLeft > 0);
  return bomber?.x ?? null;
}

/** By now anyone has seen that the raiders won't stop coming before the boss does. */
const LONG_FIGHT_MS = 60_000;

/** Where to stand in a boss fight, warnings aside; null when there is none, or nothing to shoot. */
export function bossSpot(run: Run, knowsWeakPoints: boolean, leftOver: (run: Run, pack: Pack) => number): number | null {
  const { fight } = run.bosses;
  if (fight === null) return null;
  const pack = run.packs.list.find((p) => p.stance !== 'passing' && p.z > 60 && p.z < 460);
  if (pack !== undefined && fight.fightMs < LONG_FIGHT_MS && leftOver(run, pack) > 0) return pack.x;
  const { parts } = fight;
  if (parts.length === 0) {
    // Between the Overlord's sections there are gates to take instead.
    return run.gates.list.some((pair) => pair.taken === null) ? null : fight.x;
  }
  if (!knowsWeakPoints) return parts.reduce((a, b) => (b.maxHealth > a.maxHealth ? b : a)).x;
  const worth = ({ armor, health, x }: (typeof parts)[number]): number => armor * 1000 - health * 0.02 - Math.abs(x - run.car.x) * 0.3;
  return parts.reduce((a, b) => (worth(b) > worth(a) ? b : a)).x;
}
