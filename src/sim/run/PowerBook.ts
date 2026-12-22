import {
  MAX_POWER_LEVEL,
  POWER_TIERS,
  type PowerId,
  type PowerTier,
} from '../content/powers';

/** Which powers this run owns, at which level. */
export class PowerBook {
  private readonly levels = new Map<PowerId, number>();

  constructor(
    readonly slots: number,
    private readonly firstLevel: number,
  ) {}

  get owned(): readonly PowerId[] {
    return [...this.levels.keys()];
  }

  get isFull(): boolean {
    return this.levels.size >= this.slots;
  }

  level(id: PowerId): number {
    return this.levels.get(id) ?? 0;
  }

  /** Numbers for the owned level, or null when not owned. */
  tier<P extends PowerId>(id: P): PowerTier<P> | null {
    const level = this.level(id);
    return level === 0 ? null : (POWER_TIERS[id][level - 1] as PowerTier<P>);
  }

  levelAfterPick(id: PowerId): number {
    const level = this.level(id);
    return level === 0 ? this.firstLevel : Math.min(MAX_POWER_LEVEL, level + 1);
  }

  canTake(id: PowerId): boolean {
    const level = this.level(id);
    return level === 0 ? !this.isFull : level < MAX_POWER_LEVEL;
  }

  take(id: PowerId): void {
    if (this.canTake(id)) this.levels.set(id, this.levelAfterPick(id));
  }

  /** For debug links. */
  set(id: PowerId, level: number): void {
    if (this.level(id) > 0 || !this.isFull) this.levels.set(id, level);
  }
}
