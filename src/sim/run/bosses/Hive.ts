import { HIVE } from '../../content/enemies';
import { SIGHT } from '../../geometry';
import { approach } from '../enemies/Vehicles';
import { BossFight, easeOut, type BossPart, type BossSection, type BossStrength, type BossWorld } from './BossFight';

type Act = 'rest' | 'warn' | 'open' | 'aim' | 'slam' | 'down' | 'back';
/** Index of the hull among the parts, after the doors. */
const HULL = 3;
export type DoorState = 'closed' | 'open' | 'wrecked';

/** Raiders pour out of its doors, one after another. Shoot the doors, then what is behind them. */
export class Hive extends BossFight<Act> {
  readonly id = 'hive';
  readonly doors: DoorState[] = ['closed', 'closed', 'closed'];
  /** Which door is about to open or open. */
  active = 0;
  private readonly doorParts: readonly BossPart[];
  private readonly hull: BossPart;
  private goalX = 0;

  constructor(world: BossWorld, strength: BossStrength) {
    super(world, strength, 'rest', HIVE.enterMs, HIVE.dyingMs);
    this.z = SIGHT + 240;
    this.doorParts = HIVE.doorX.map((dx, i) =>
      this.addPart(i, strength.health * HIVE.doorHealth, dx, -HIVE.doorZ, HIVE.doorHalfWidth, 24, HIVE.closedArmor),
    );
    const rest = strength.health * (1 - HIVE.doorHealth * HIVE.doorX.length);
    this.hull = this.addPart(HULL, rest, 0, 0, HIVE.halfWidth, HIVE.halfLength, HIVE.hullArmor);
  }

  get sections(): readonly BossSection[] {
    return [...this.doorParts, this.hull].map(({ health, maxHealth }) => ({ left: health, full: maxHealth }));
  }

  /** All doors are gone and the hull lies open. */
  get open(): boolean {
    return this.doors.every((door) => door === 'wrecked');
  }

  protected enter(t: number): void {
    this.z = SIGHT + 240 + (HIVE.holdZ - SIGHT - 240) * easeOut(t);
  }

  protected fight(ms: number): void {
    const dt = ms / 1000;
    const { warnings, packs, car, ctx } = this.world;
    switch (this.act) {
      case 'rest':
        this.x = approach(this.x, this.goalX, 60 * dt);
        if (this.actMs < HIVE.restMs) return;
        if (this.open) {
          this.goalX = car.x < 0 ? -HIVE.slamX : HIVE.slamX;
          this.warn(this.goalX);
          this.go('aim');
          return;
        }
        this.active = this.nextDoor();
        this.warn(this.doorX);
        this.go('warn');
        return;
      case 'warn':
        warnings.lane(this.attackId * 4, this.doorX, HIVE.doorHalfWidth, this.z - HIVE.halfLength, this.actMs / HIVE.warnMs);
        if (this.actMs < HIVE.warnMs) return;
        this.doors[this.active] = 'open';
        this.doorParts[this.active]!.armor = 1;
        packs.spawn(this.doorX, this.z - HIVE.halfLength - 70, this.world.packSize(HIVE.packSize), 'raider', this.softness);
        this.expose();
        this.go('open');
        return;
      case 'open':
        if (this.actMs < HIVE.openMs) return;
        this.doors[this.active] = 'closed';
        this.doorParts[this.active]!.armor = HIVE.closedArmor;
        this.goalX = this.world.rng.pick([-70, 0, 70]);
        this.go('rest');
        return;
      case 'aim':
        this.x = approach(this.x, this.goalX, 420 * dt);
        warnings.lane(this.attackId * 4, this.goalX, HIVE.halfWidth, this.z - HIVE.halfLength, this.actMs / HIVE.aimMs);
        if (this.actMs < HIVE.aimMs) return;
        ctx.emit({ type: 'charging', by: this.id, x: this.x });
        this.go('slam');
        return;
      case 'slam':
        warnings.lane(this.attackId * 4, this.goalX, HIVE.halfWidth, this.z, 1);
        this.z = approach(this.z, HIVE.slamZ, HIVE.slamSpeed * dt);
        if (this.z > HIVE.slamZ) return;
        this.slam();
        this.go('down');
        return;
      case 'down':
        if (this.actMs >= HIVE.restMs) this.go('back');
        return;
      case 'back':
        this.z = approach(this.z, HIVE.holdZ, ((HIVE.holdZ - HIVE.slamZ) * ms) / HIVE.backMs);
        if (this.z < HIVE.holdZ) return;
        this.goalX = 0;
        this.go('rest');
        return;
    }
  }

  protected partLost(part: BossPart): boolean {
    if (part === this.hull) {
      this.lost(HULL, 0, this.x, this.z);
      return true;
    }
    this.doors[part.index] = 'wrecked';
    const left = this.doors.filter((door) => door !== 'wrecked').length;
    this.lost(part.index, left + 1, part.x, part.z);
    if (left === 0) {
      this.hull.armor = 1;
      this.expose();
    }
    if (left === 0 || part.index === this.active) this.go('rest');
    return false;
  }

  private get doorX(): number {
    return this.x + HIVE.doorX[this.active]!;
  }

  private nextDoor(): number {
    for (let step = 1; step <= this.doors.length; step++) {
      const door = (this.active + step) % this.doors.length;
      if (this.doors[door] === 'closed') return door;
    }
    return this.active;
  }

  private slam(): void {
    const { soldiers, ctx } = this.world;
    const [left, right] = [this.x - HIVE.halfWidth, this.x + HIVE.halfWidth];
    soldiers.sweep({ cause: 'boss', left, right, z: 50, most: HIVE.soldiers, carDamage: HIVE.carDamage });
    ctx.emit({ type: 'bossSlammed', id: this.id, x: this.x, z: this.z - HIVE.halfLength });
  }
}
