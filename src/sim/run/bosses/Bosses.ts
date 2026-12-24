import { BOSS_REPAIR, type BossId } from '../../content/enemies';
import type { Point } from '../../geometry';
import type { DamageSource } from '../events';
import { box, type TargetGroup, type TargetRank } from '../Targets';
import type { BossFight, BossPart, BossStrength, BossWorld } from './BossFight';
import { Hive } from './Hive';
import { Overlord } from './Overlord';
import { Plow } from './Plow';
import { TwinFangs } from './TwinFangs';

export type AnyBoss = Plow | TwinFangs | Hive | Overlord;

const BOSSES: Record<BossId, new (world: BossWorld, strength: BossStrength) => AnyBoss> = {
  plow: Plow,
  fangs: TwinFangs,
  hive: Hive,
  overlord: Overlord,
};

/** The elite or final boss on the road, if there is one. */
export class Bosses implements TargetGroup<BossPart> {
  readonly kind = 'boss';
  fight: AnyBoss | null = null;

  constructor(
    private readonly world: BossWorld,
    /** Called once the last explosion is over. */
    private readonly onDefeated: () => void,
  ) {}

  get list(): readonly BossPart[] {
    return this.fight === null ? NONE : this.fight.parts;
  }

  start(id: BossId, strength: BossStrength): void {
    this.fight = new BOSSES[id](this.world, strength);
    this.world.ctx.emit({ type: 'bossEntered', id });
  }

  rankOf(): TargetRank {
    return this.fight?.id === 'overlord' ? 'boss' : 'elite';
  }

  halfDepthAt(part: BossPart, x: number): number {
    return box.halfDepthAt(part, x, part.halfWidth, part.halfLength);
  }

  gapTo(part: BossPart, from: Point): number {
    return box.gapTo(part, from, part.halfWidth, part.halfLength);
  }

  damage(part: BossPart, amount: number, source: DamageSource, x?: number, z?: number): void {
    const { fight } = this;
    if (fight === null || part.health <= 0) return;
    const wasFighting = fight.phase === 'fighting';
    fight.hurt(part, amount, source, x, z);
    if (wasFighting && fight.phase === 'dying') this.fall(fight);
  }

  step(dtMs: number): void {
    const { fight } = this;
    if (fight === null) return;
    fight.step(dtMs);
    if (fight.phase !== 'gone') return;
    this.fight = null;
    this.world.ctx.safe = false;
    this.world.ctx.emit({ type: 'bossDefeated', id: fight.id, x: fight.x, z: fight.z });
    this.onDefeated();
  }

  /** Its raiders lose heart and everything it threw is gone, so the last explosions are yours to watch. */
  private fall(fight: BossFight): void {
    const { ctx, car, bombs, shots, hazards, packs } = this.world;
    const { id, x, z } = fight as AnyBoss;
    ctx.safe = true;
    ctx.stats.bossesBeaten += 1;
    ctx.countKill(id);
    bombs.clear();
    shots.clear();
    hazards.clear();
    packs.rout();
    car.repair(car.maxHealth * BOSS_REPAIR);
    ctx.emit({ type: 'bossDying', id, x, z });
    ctx.felled({ rank: this.rankOf(), count: 1, x, z, last: true });
  }
}

const NONE: readonly BossPart[] = [];
