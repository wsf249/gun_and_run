import { CRATE, GATE, RAMMER } from '../content/combat';
import type { Point } from '../geometry';
import type { Barricades } from './Barricades';
import type { Crates } from './Crates';
import type { DamageSource } from './events';
import { gateSideAt, type Gates } from './Gates';
import { packRadius, type Pack, type Packs } from './Packs';
import type { Rammer, Rammers } from './Rammers';

export interface Hit {
  /** Where along the bullet's column it is stopped. */
  readonly z: number;
  apply(damage: number, source: DamageSource): void;
}

/** Something powers can aim at. */
export type Foe =
  | { readonly kind: 'pack'; readonly body: Pack }
  | { readonly kind: 'rammer'; readonly body: Rammer };

/** The one place that knows what can be shot and what stands in front of what. */
export class Combat {
  constructor(
    readonly gates: Gates,
    readonly packs: Packs,
    readonly crates: Crates,
    readonly rammers: Rammers,
    readonly barricades: Barricades,
  ) {}

  /** Nearest thing a bullet at `x` meets while moving from `fromZ` to `toZ`. */
  firstHit(x: number, fromZ: number, toZ: number): Hit | null {
    let best: Hit | null = null;
    const consider = (front: number, back: number, apply: Hit['apply']): void => {
      if (front > toZ || back < fromZ || (best !== null && best.z <= front)) return;
      best = { z: Math.max(front, fromZ), apply };
    };
    for (const pack of this.packs.list) {
      const r = packRadius(pack.count);
      const dx = x - pack.x;
      if (pack.count === 0 || Math.abs(dx) >= r) continue;
      const depth = Math.sqrt(r * r - dx * dx);
      const front = pack.z - depth;
      consider(front, pack.z + depth, (d, source) => this.packs.damage(pack, d, source, x, front));
    }
    for (const crate of this.crates.list) {
      if (crate.health <= 0 || Math.abs(x - crate.x) >= CRATE.halfWidth) continue;
      const front = crate.z - CRATE.halfLength;
      consider(front, crate.z + CRATE.halfLength, (d, source) =>
        this.crates.damage(crate, d, source, x, front),
      );
    }
    for (const rammer of this.rammers.list) {
      if (rammer.health <= 0 || Math.abs(x - rammer.x) >= RAMMER.halfWidth) continue;
      const front = rammer.z - RAMMER.halfLength;
      consider(front, rammer.z + RAMMER.halfLength, (d, source) =>
        this.rammers.damage(rammer, d, source, x, front),
      );
    }
    for (const pair of this.gates.list) {
      const side = gateSideAt(x);
      if (pair.taken !== null || !this.gates.stopsBullets(pair[side])) continue;
      const front = pair.z - GATE.chargeHalfLength;
      consider(front, pair.z + GATE.chargeHalfLength, (d, source) =>
        this.gates.charge(pair, side, d, source, x),
      );
    }
    for (const line of this.barricades.list) {
      if (!this.barricades.stopsBullets(line)) continue;
      consider(line.z - 12, line.z + 12, (d, source) =>
        this.barricades.damage(line, d, source, x, line.z),
      );
    }
    return best;
  }

  /** Hits everything within the circle once. */
  blast(at: Point, radius: number, damage: number, source: DamageSource, stunMs = 0): void {
    const near = (body: Point, size: number): boolean =>
      Math.hypot(body.x - at.x, body.z - at.z) < radius + size;
    for (const pack of this.packs.list) {
      if (pack.count === 0 || !near(pack, packRadius(pack.count))) continue;
      if (stunMs > 0) this.packs.stun(pack, stunMs);
      this.packs.damage(pack, damage, source);
    }
    for (const rammer of this.rammers.list) {
      if (rammer.health <= 0 || !near(rammer, RAMMER.halfWidth)) continue;
      this.rammers.damage(rammer, damage, source);
    }
    for (const crate of this.crates.list) {
      if (crate.health > 0 && near(crate, CRATE.halfWidth)) this.crates.damage(crate, damage, source);
    }
    for (const line of this.barricades.list) {
      if (Math.abs(line.z - at.z) < radius) this.barricades.damage(line, damage, source, at.x);
    }
  }

  /** Living raiders and vehicles ahead within `range`, nearest first. */
  foesWithin(range: number): Foe[] {
    const inRange = (z: number): boolean => z < range && z > -60;
    const foes: Foe[] = [];
    for (const body of this.packs.list) {
      if (body.count > 0 && inRange(body.z)) foes.push({ kind: 'pack', body });
    }
    for (const body of this.rammers.list) {
      if (body.health > 0 && inRange(body.z)) foes.push({ kind: 'rammer', body });
    }
    return foes.sort((a, b) => a.body.z - b.body.z);
  }

  strike(foe: Foe, damage: number, source: DamageSource, stunMs: number): void {
    if (foe.kind === 'pack') {
      if (stunMs > 0) this.packs.stun(foe.body, stunMs);
      this.packs.damage(foe.body, damage, source);
    } else {
      if (stunMs > 0) this.rammers.stun(foe.body, stunMs);
      this.rammers.damage(foe.body, damage, source);
    }
  }
}
