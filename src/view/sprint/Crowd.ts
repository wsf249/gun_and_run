import type { ObjectPool } from '../../util/ObjectPool';
import { slotOffset, type Point } from '../../sim/geometry';
import type { Projection } from './Projection';
import type { Sprite } from './sprites';

/** Everything here is cosmetic: the sim only knows how many runners there are and where. */
interface Runner {
  sprite: Sprite;
  slot: number;
  /** Road position across; distance is kept relative to the crowd so it never lags behind. */
  x: number;
  z: number;
  vx: number;
  vz: number;
  stiffness: number;
  phase: number;
  jitterX: number;
  jitterZ: number;
  flashMs: number;
}

export interface CrowdStyle {
  readonly frames: readonly [string, string];
  readonly coreSlots: number;
  /** Half-width of the road, so nobody runs off it. */
  readonly roadLimit: number;
}

const STRIDE_PER_MS = 0.0125;
const BOB = 4;
const DAMPING = 1.55;
const JOIN_FLASH_MS = 320;
const JITTER = 4;

/** `z` is relative to the crowd, like `Runner.z`. */
export type FallListener = (x: number, z: number) => void;

/** Up to 60 runners that hold slots on a spiral, each following a little later than the next. */
export class Crowd {
  private runners: Runner[] = [];
  private readonly spare: Runner[] = [];

  constructor(
    private readonly pool: ObjectPool<Sprite>,
    private readonly projection: Projection,
    private readonly style: CrowdStyle,
  ) {}

  get count(): number {
    return this.runners.length;
  }

  /** `from` says where newcomers start, relative to the crowd; without it they are simply there. */
  grow(total: number, centerX: number, from: ((index: number) => Point) | null): void {
    for (let slot = this.runners.length; slot < total; slot++) {
      const place = from?.(slot) ?? slotOffset(slot, this.style.coreSlots);
      const sprite = this.pool.acquire();
      const runner = this.spare.pop() ?? blankRunner(sprite);
      runner.sprite = sprite;
      sprite.setVisible(true).setAlpha(1).setTint(0xffffff);
      runner.slot = slot;
      runner.x = centerX + place.x;
      runner.z = place.z;
      runner.vx = 0;
      runner.vz = 0;
      runner.stiffness = 9 + Math.random() * 8;
      runner.phase = Math.random() * Math.PI * 2;
      runner.jitterX = (Math.random() - 0.5) * JITTER;
      runner.jitterZ = (Math.random() - 0.5) * JITTER;
      runner.flashMs = from === null ? 0 : JOIN_FLASH_MS;
      this.runners.push(runner);
    }
  }

  /** Takes the runners nearest the blow, then the outermost ones step into the gaps. */
  shrink(total: number, blowX: number, blowZ: number, onFall: FallListener): void {
    if (this.runners.length <= total) return;
    const reach = (r: Runner): number => Math.hypot(r.x - blowX, r.z - blowZ);
    this.runners.sort((a, b) => reach(b) - reach(a));
    while (this.runners.length > total) {
      const fallen = this.runners.pop()!;
      onFall(fallen.x, fallen.z);
      this.pool.release(fallen.sprite);
      this.spare.push(fallen);
    }
    const held = new Set(this.runners.map((r) => r.slot));
    let gap = 0;
    for (const runner of this.runners) {
      if (runner.slot < total) continue;
      while (held.has(gap)) gap += 1;
      runner.slot = gap;
      gap += 1;
    }
  }

  clear(): void {
    for (const runner of this.runners) {
      this.pool.release(runner.sprite);
      this.spare.push(runner);
    }
    this.runners.length = 0;
  }

  update(dtMs: number, timeMs: number, centerX: number, centerZ: number, running: boolean): void {
    const dt = Math.min(dtMs, 34) / 1000;
    const { projection, style } = this;
    for (const r of this.runners) {
      const slot = slotOffset(r.slot, style.coreSlots);
      const goalX = clampTo(centerX + slot.x + r.jitterX, style.roadLimit);
      const goalZ = slot.z + r.jitterZ;
      const pull = r.stiffness * r.stiffness;
      const drag = DAMPING * r.stiffness;
      r.vx += (pull * (goalX - r.x) - drag * r.vx) * dt;
      r.vz += (pull * (goalZ - r.z) - drag * r.vz) * dt;
      r.x += r.vx * dt;
      r.z += r.vz * dt;
      this.draw(r, dtMs, timeMs, centerZ, projection, running);
    }
  }

  private draw(
    r: Runner,
    dtMs: number,
    timeMs: number,
    centerZ: number,
    projection: Projection,
    running: boolean,
  ): void {
    const z = centerZ + r.z;
    const scale = projection.scale(z);
    const swing = running ? Math.sin(timeMs * STRIDE_PER_MS + r.phase) : 0;
    r.sprite
      .setPosition(projection.x(r.x, z), projection.y(z) - Math.abs(swing) * BOB)
      .setScale(scale)
      .setRotation(clampTo(r.vx * 0.0009, 0.45) + swing * 0.06)
      .setFrame(this.style.frames[swing > 0 ? 1 : 0]!, false, false);
    if (r.flashMs > 0) {
      r.flashMs -= dtMs;
      r.sprite.setTint(r.flashMs > 0 ? 0x86efac : 0xffffff);
    }
  }
}

function clampTo(value: number, limit: number): number {
  return Math.min(limit, Math.max(-limit, value));
}

function blankRunner(sprite: Sprite): Runner {
  return {
    sprite,
    slot: 0,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    stiffness: 12,
    phase: 0,
    jitterX: 0,
    jitterZ: 0,
    flashMs: 0,
  };
}
