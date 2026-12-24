import { powersFor } from '../content/supplies';
import {
  MAX_POWER_LEVEL,
  POWERS,
  POWER_TIERS,
  type PowerId,
  type PowerTier,
} from '../content/powers';

export interface PowerBookOptions {
  readonly slots: number;
  /** Level a power starts at. */
  readonly firstLevel: number;
  /** What crates may offer. */
  readonly unlocked: readonly PowerId[];
  readonly hasSquad: boolean;
}

/** Which powers this run owns, at which level. */
export class PowerBook {
  /** Multiplies all damage; raised by a boost once everything is maxed. */
  damageBoost = 1;
  /** Everything a crate in this run could ever offer. */
  readonly pool: readonly PowerId[];
  private readonly levels = new Map<PowerId, number>();
  private readonly tiers = new Map<PowerId, unknown>();

  constructor(private readonly options: PowerBookOptions) {
    this.pool = powersFor(options.unlocked, options.hasSquad);
  }

  get slots(): number {
    return this.options.slots;
  }

  get hasSquad(): boolean {
    return this.options.hasSquad;
  }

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
    return (this.tiers.get(id) as PowerTier<P> | undefined) ?? null;
  }

  levelAfterPick(id: PowerId): number {
    const level = this.level(id);
    return level === 0 ? this.options.firstLevel : Math.min(MAX_POWER_LEVEL, level + 1);
  }

  canTake(id: PowerId): boolean {
    const level = this.level(id);
    return level === 0 ? !this.isFull : level < MAX_POWER_LEVEL;
  }

  take(id: PowerId): void {
    if (this.canTake(id)) this.write(id, this.levelAfterPick(id));
  }

  /** For debug links and tests. Ignores what the car can't use, like a real draft. */
  set(id: PowerId, level: number): void {
    if (POWERS[id].needsSquad && !this.hasSquad) return;
    if (this.level(id) > 0 || !this.isFull) this.write(id, level);
  }

  private write(id: PowerId, level: number): void {
    this.levels.set(id, level);
    this.tiers.set(id, POWER_TIERS[id][level - 1]);
  }
}
