import type { ObjectPool } from '../../util/ObjectPool';
import { RIFLE, type Point } from '../../sim/geometry';
import { ART_SCALE, type RunFrame } from '../art/sheets';
import type { Light } from '../art/looks';
import type { Projection } from './Projection';
import { castShadow, showFrame, tintBy, type Sprite, type Stamps } from '../art/sprites';
import { picture } from '../quality';

/** Everything here is cosmetic: the sim only knows how many runners there are and where. */
export interface Runner {
  sprite: Sprite;
  shadow: Sprite;
  cycle: RunCycle;
  slot: number;
  /** Where that slot is, relative to the middle of the crowd. */
  slotX: number;
  slotZ: number;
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
  /** Left of the kick of its last shot. */
  firedMs: number;
}

/** Four steps of one run. */
export type RunCycle = readonly RunFrame[];

export interface CrowdStyle {
  /** Each runner takes one of these at random; list a cycle twice to see it twice as often. */
  readonly cycles: readonly RunCycle[];
  readonly light: Light;
  readonly depth: number;
  /** For runners up the road from the middle, when something stands in the crowd. */
  readonly depthAhead?: number;
  /** Stretches the crowd lengthwise; only the picture, the sim's crowd stays round. */
  readonly stretch?: number;
  /** Where each of them stands; ask for `lineUp` or `regroup` when that changes. */
  readonly placeOf: (slot: number) => Point;
  /** Shown while the crowd is in the air. */
  readonly airborne?: RunFrame;
  /** Muzzle flashes, for a crowd that shoots. */
  readonly flashes?: Stamps;
  /** Half-width of the road, so nobody runs off it. */
  readonly roadLimit: number;
}

/** Full run cycles per millisecond. */
const STRIDES_PER_MS = 0.0023;
const BOB = 3;
const DAMPING = 1.55;
const JOIN_FLASH_MS = 320;
const JITTER = 4;
/** A shot's flash, and how far the kick throws the shooter back. */
const FIRED_MS = 110;
const KICK_PX = 5;
/** Whoever is still this far from their place is running there, not shooting. */
const OUT_OF_PLACE = 90;
const STRAIGHT_AFTER = 190;
/** From the middle of a runner down to the ground that its shadow is cast from. */
const FEET = 6;

/** `z` is relative to the crowd, like `Runner.z`. */
export type FallListener = (x: number, z: number, frame: RunFrame) => void;

/** Runners that hold slots on a spiral, each following a little later than the next. */
export class Crowd {
  private runners: Runner[] = [];
  private readonly spare: Runner[] = [];
  private chilled = false;

  constructor(
    private readonly pool: ObjectPool<Sprite>,
    private readonly shadows: ObjectPool<Sprite>,
    private readonly projection: Projection,
    private readonly style: CrowdStyle,
  ) {}

  get count(): number {
    return this.runners.length;
  }

  /** `from` says where newcomers start, relative to the crowd; without it they are simply there. */
  grow(total: number, centerX: number, from: ((index: number) => Point) | null): void {
    for (let slot = this.runners.length; slot < total; slot++) {
      const place = from?.(slot) ?? this.placeOf(slot);
      const sprite = this.pool.acquire();
      const shadow = this.shadows.acquire().setVisible(true);
      const { cycles } = this.style;
      const cycle = cycles[Math.floor(Math.random() * cycles.length)]!;
      const runner = this.spare.pop() ?? blankRunner(sprite, shadow, cycle);
      runner.sprite = sprite;
      runner.shadow = shadow;
      runner.cycle = cycle;
      tintBy(sprite.setVisible(true).setAlpha(1), this.chilled);
      runner.slot = slot;
      runner.x = centerX + place.x;
      runner.z = place.z;
      runner.vx = 0;
      runner.vz = 0;
      runner.stiffness = 9 + Math.random() * 8;
      runner.phase = Math.random();
      runner.jitterX = (Math.random() - 0.5) * JITTER;
      runner.jitterZ = (Math.random() - 0.5) * JITTER;
      runner.flashMs = from === null ? 0 : JOIN_FLASH_MS;
      runner.firedMs = 0;
      this.runners.push(runner);
      this.layer(runner);
    }
  }

  /** Takes the runners nearest the blow, then the outermost ones step into the gaps. */
  shrink(total: number, blowX: number, blowZ: number, onFall: FallListener): void {
    if (this.runners.length <= total) return;
    const reach = (r: Runner): number => Math.hypot(r.x - blowX, r.z - blowZ);
    this.runners.sort((a, b) => reach(b) - reach(a));
    while (this.runners.length > total) {
      const fallen = this.runners.pop()!;
      onFall(fallen.x, fallen.z, fallen.cycle[0]!);
      this.retire(fallen);
    }
    const held = new Set(this.runners.map((r) => r.slot));
    let gap = 0;
    for (const runner of this.runners) {
      if (runner.slot < total) continue;
      while (held.has(gap)) gap += 1;
      runner.slot = gap;
      this.layer(runner);
      gap += 1;
    }
  }

  /** Hands over the outermost `count` runners on one side, who stay where they are for now. */
  release(count: number, side: -1 | 1): Runner[] {
    this.runners.sort((a, b) => (a.x - b.x) * side);
    return this.runners.splice(Math.max(0, this.runners.length - count));
  }

  /** Takes over runners released by a crowd of the same kind. */
  adopt(runners: readonly Runner[]): void {
    this.runners.push(...runners);
  }

  /** Gives everyone the free place nearest to where they are, as crowds do when they part. */
  regroup(centerX: number): void {
    const free = [...this.runners];
    this.runners = [];
    for (let slot = 0; free.length > 0; slot++) {
      const place = this.placeOf(slot);
      const away = (r: Runner): number => Math.hypot(r.x - centerX - place.x, r.z - place.z);
      const nearest = free.reduce((a, b) => (away(b) < away(a) ? b : a));
      free.splice(free.indexOf(nearest), 1);
      nearest.slot = slot;
      this.runners.push(nearest);
      this.layer(nearest);
    }
  }

  /** The one who holds this place has just fired. */
  fired(slot: number): void {
    const runner = this.runners.find((r) => r.slot === slot);
    if (runner !== undefined) runner.firedMs = FIRED_MS;
  }

  /**
   * How far across the road a shot is from its shooter, who runs a little behind the place that the
   * rules shoot from. Fades over the first part of its way, so that it leaves the rifle it came from.
   */
  strayOf(slot: number, centerX: number, z: number): number {
    const runner = this.runners.find((r) => r.slot === slot);
    if (runner === undefined) return 0;
    const { stretch = 1, roadLimit } = this.style;
    const flown = z - runner.slotZ * stretch - RIFLE.z;
    const stray = runner.x - clampTo(centerX + runner.slotX, roadLimit);
    return flown > STRAIGHT_AFTER || Math.abs(stray) > OUT_OF_PLACE ? 0 : stray * (1 - Math.max(0, flown) / STRAIGHT_AFTER);
  }

  /** Sends everyone to where they stand now. */
  lineUp(): void {
    for (const runner of this.runners) this.layer(runner);
  }

  private placeOf(slot: number): Point {
    return this.style.placeOf(slot);
  }

  /** Whoever stands nearer covers whoever is further up the road. */
  private layer(r: Runner): void {
    const { x, z } = this.placeOf(r.slot);
    r.slotX = x;
    r.slotZ = z;
    const { depth, depthAhead = depth } = this.style;
    r.sprite.setDepth((z > 0 ? depthAhead : depth) - z / 1000);
  }

  clear(): void {
    for (const runner of this.runners) this.retire(runner);
    this.runners.length = 0;
  }

  private retire(runner: Runner): void {
    this.pool.release(runner.sprite);
    this.shadows.release(runner.shadow);
    this.spare.push(runner);
  }

  /** For a crowd that is stunned or slowed. */
  setChilled(on: boolean): void {
    if (on === this.chilled) return;
    this.chilled = on;
    for (const r of this.runners) tintBy(r.sprite, on);
  }

  update(dtMs: number, timeMs: number, centerX: number, centerZ: number, running: boolean, liftPx = 0): void {
    const dt = Math.min(dtMs, 34) / 1000;
    const { projection, style } = this;
    const { stretch = 1 } = style;
    style.flashes?.start();
    for (const r of this.runners) {
      const goalX = clampTo(centerX + r.slotX + r.jitterX, style.roadLimit);
      const goalZ = r.slotZ * stretch + r.jitterZ;
      const pull = r.stiffness * r.stiffness;
      const drag = DAMPING * r.stiffness;
      r.vx += (pull * (goalX - r.x) - drag * r.vx) * dt;
      r.vz += (pull * (goalZ - r.z) - drag * r.vz) * dt;
      r.x += r.vx * dt;
      r.z += r.vz * dt;
      this.draw(r, dtMs, timeMs, centerZ, projection, running, liftPx);
    }
    style.flashes?.finish();
  }

  private draw(
    r: Runner,
    dtMs: number,
    timeMs: number,
    centerZ: number,
    projection: Projection,
    running: boolean,
    liftPx: number,
  ): void {
    const z = centerZ + r.z;
    const scale = projection.scale(z);
    const stride = running ? (timeMs * STRIDES_PER_MS + r.phase) % 1 : 0.3;
    const swing = Math.sin(stride * Math.PI * 2);
    const x = projection.x(r.x, z);
    const y = projection.y(z);
    const { runnerShadows } = picture();
    if (r.shadow.visible !== runnerShadows) r.shadow.setVisible(runnerShadows);
    if (runnerShadows) castShadow(r.shadow, x, y + FEET * scale, this.style.light, scale);
    showFrame(r.sprite, liftPx > 0 && this.style.airborne !== undefined ? this.style.airborne : r.cycle[Math.floor(stride * r.cycle.length)]!)
      .setPosition(x, y - Math.abs(swing) * BOB - liftPx + KICK_PX * (r.firedMs / FIRED_MS))
      .setScale(scale * ART_SCALE)
      .setRotation(clampTo(r.vx * 0.0009, 0.45) + swing * 0.05);
    if (r.firedMs > 0) {
      const { flashes, roadLimit } = this.style;
      const inPlace = Math.abs(r.x) < roadLimit && r.flashMs <= 0;
      if (flashes !== undefined && inPlace) {
        flashes.next().setPosition(x + RIFLE.x * scale, y - RIFLE.z * scale).setScale(scale * ART_SCALE * (0.85 + 0.55 * (r.firedMs / FIRED_MS)));
      }
      r.firedMs = Math.max(0, r.firedMs - dtMs);
    }
    if (r.flashMs > 0) {
      r.flashMs -= dtMs;
      tintBy(r.sprite, this.chilled, r.flashMs > 0 ? 0x86efac : 0xffffff);
    }
  }
}

function clampTo(value: number, limit: number): number {
  return Math.min(limit, Math.max(-limit, value));
}

function blankRunner(sprite: Sprite, shadow: Sprite, cycle: RunCycle): Runner {
  return {
    sprite,
    shadow,
    cycle,
    slot: 0,
    slotX: 0,
    slotZ: 0,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    stiffness: 12,
    phase: 0,
    jitterX: 0,
    jitterZ: 0,
    flashMs: 0,
    firedMs: 0,
  };
}
