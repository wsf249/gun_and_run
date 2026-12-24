import { CRIT_DAMAGE, PACK } from '../../src/sim/content/combat';
import { DRUM_TRUCK } from '../../src/sim/content/enemies';
import { CAR_HALF_LENGTH, clamp, packHalfDepth, packHalfWidth } from '../../src/sim/geometry';
import { rushing, type Pack } from '../../src/sim/run/Packs';
import type { Run } from '../../src/sim/run/Run';
import type { Limits } from './people';

/** Coarse enough to be quick, fine enough to tell a dodge from a clash. */
const LOOK_AHEAD_S = 0.05;

/** Share of the squad's shots that go past something narrow in the middle. */
const WIDE_MISSES = 0.2;

/** Damage a second into one target straight ahead. */
export function gunDps(run: Run): number {
  const { gun } = run.car.definition;
  const extra = run.powers.tier('extra_barrel')?.damageShare ?? 0;
  const shots = gun.barrels * gun.volleysPerSecond * gun.damage * (1 + extra);
  const crits = 1 + gun.critChance * (CRIT_DAMAGE - 1);
  const car = shots * crits * ((1 + gun.farDamage) / 2) * run.rule.damage * Math.max(0.6, run.rule.fireRate);
  return car + run.squad.firepower * run.car.definition.squadDamage * (1 - WIDE_MISSES);
}

export function secondsAway(run: Run, z: number): number {
  return z / run.mode.roadSpeed;
}

/** Raiders still standing once a pack gets here, for someone who stays in front of it. */
export function leftOver(run: Run, pack: Pack): number {
  const reach = Math.min(pack.z, run.car.definition.gun.range);
  const shotDown = (gunDps(run) * Math.max(0, secondsAway(run, reach) - 0.6)) / pack.raiderHealth;
  const left = Math.max(0, pack.count - shotDown);
  return left <= run.car.definition.crushes ? 0 : left;
}

/**
 * Share of a pack that still meets the squad if the car now heads for `goX`: raiders chase, thumbs
 * take time, and those too far aside run past.
 */
export function shareMet(run: Run, pack: Pack, goX: number, limits: Limits): number {
  const { rallied } = run.packs;
  const closing = run.mode.roadSpeed + PACK.runSpeed + (rallied ? DRUM_TRUCK.runSpeed : 0);
  const eager = (rallied ? DRUM_TRUCK.chase : 1) * LOOK_AHEAD_S;
  const steer = Math.min(limits.thumbSpeed, run.car.definition.steerSpeed) * LOOK_AHEAD_S;
  const squad = run.squad.radius || CAR_HALF_LENGTH;
  const halfWidth = packHalfWidth(pack);
  const reachX = (squad + halfWidth) * 0.86;
  const reachZ = (squad + packHalfDepth(pack.count)) * 0.86;
  const grab = Math.max(run.car.halfWidth, run.squad.radius * 0.85) + PACK.grab;
  let { x, z } = pack;
  let carX = run.car.x;
  for (let t = 0; z > -squad; t += LOOK_AHEAD_S) {
    if (t * 1000 >= limits.delayMs) carX += clamp(goX - carX, -steer, steer);
    const rush = rushing({ ...pack, z });
    const chase = (rush ? PACK.rushChase : z < PACK.chaseWithin ? PACK.chaseSpeed : 0) * eager;
    x += clamp(carX - x, -chase, chase);
    z -= (closing + (rush ? PACK.rushSpeed : 0)) * LOOK_AHEAD_S;
    const aside = Math.abs(x - carX);
    // A pack is a wide oval, so its ends hold few.
    if (Math.hypot(aside / reachX, z / reachZ) < 1) return Math.min(1, slice((aside + grab) / halfWidth) - slice((aside - grab) / halfWidth));
  }
  return 0;
}

/** Share of a circle of radius 1 to the left of `at`. */
function slice(at: number): number {
  const x = clamp(at, -1, 1);
  return 0.5 + (x * Math.sqrt(1 - x * x) + Math.asin(x)) / Math.PI;
}
