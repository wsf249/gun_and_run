import type Phaser from 'phaser';
import { getSettings } from '../../save/session';
import type { ObjectPool } from '../../util/ObjectPool';
import { ART_SCALE, RUN_ART, type RunFrame } from '../art/sheets';
import { DEPTH } from '../art/palette';
import { picture } from '../quality';
import { addArt, addDigits, hiddenPool, setDigits, showFrame, type Digits, type Sprite } from '../art/sprites';

interface Particle {
  sprite: Sprite;
  pool: ObjectPool<Sprite>;
  vx: number;
  vy: number;
  spin: number;
  leftMs: number;
  lifeMs: number;
  fromScale: number;
  toScale: number;
  drag: number;
  arc: number;
  /** Length of a bolt piece, or 0 for shapes that keep their proportions. */
  strip: number;
  alpha: number;
  frames: readonly RunFrame[] | null;
}

/** Everything but colour and life has a resting value. */
interface Look {
  readonly color: number;
  readonly lifeMs: number;
  readonly fromScale: number;
  readonly toScale: number;
  readonly vx?: number;
  readonly vy?: number;
  readonly spin?: number;
  readonly drag?: number;
  /** Extra scale half way through its life. */
  readonly arc?: number;
  /** For lines: a thin strip of this length. */
  readonly length?: number;
  readonly angle?: number;
  readonly alpha?: number;
  /** Under everything that stands on the road. */
  readonly low?: boolean;
  /** Played through once over its life. */
  readonly frames?: readonly RunFrame[];
  /** Shown even when the screen is already full of sparks. */
  readonly must?: boolean;
}

/** A place on the screen. */
export type Spot = readonly [x: number, y: number];

const BOLT_WIDTH = 9;
const EXPLOSION: readonly RunFrame[] = ['explosion0', 'explosion1', 'explosion2', 'explosion3', 'explosion4', 'explosion5'];
/** Radius of the fireball as drawn. */
const EXPLOSION_RADIUS = 58;
const SMOKE: readonly RunFrame[] = ['smoke0', 'smoke1', 'smoke2'];
/** What flies off things that break. */
export const DEBRIS = {
  vehicle: ['debrisPlate', 'debrisBar', 'debrisGear', 'debrisTyre', 'debrisPlate'],
  crate: ['shardLarge', 'shardSmall', 'shardSmall', 'debrisBar'],
  plate: ['debrisBar', 'plate', 'debrisGear'],
  barricade: ['debrisPlank', 'debrisPlate', 'debrisTyre', 'debrisPlank'],
} as const satisfies Record<string, readonly RunFrame[]>;

interface Floater {
  label: Digits;
  leftMs: number;
  lifeMs: number;
  rise: number;
}

/** Past this, new sparks are dropped: the road must stay readable. */
const MAX_PARTICLES = 150;
const MAX_SHAKE_PX = 9;
const SHAKE_FADE_PER_MS = 0.0032;
const MERGE_MS = 260;

interface MergedDamage {
  amount: number;
  waitMs: number;
  x: number;
  y: number;
}

/** Sparks, rings, flying numbers and shake. Random here is cosmetic, so it isn't seeded. */
export class Effects {
  private readonly particles: Particle[] = [];
  private readonly spareParticles: Particle[] = [];
  private readonly floaters: Floater[] = [];
  private readonly sprites: ObjectPool<Sprite>;
  /** Dust lies under everyone's feet. Two pools, because a new depth makes the engine sort everything. */
  private readonly dustSprites: ObjectPool<Sprite>;
  private readonly labels: ObjectPool<Digits>;
  private readonly merged = new Map<number, MergedDamage>();
  private shake = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly dustColor: number,
  ) {
    this.sprites = hiddenPool(() => addArt(scene, 'dot', DEPTH.effects));
    this.dustSprites = hiddenPool(() => addArt(scene, 'puff', DEPTH.dust));
    this.labels = hiddenPool(() => addDigits(scene, 40, DEPTH.floaters));
  }

  burst(x: number, y: number, count: number, color: number, speed: number, size = 0.5): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const pace = speed * (0.35 + Math.random() * 0.65);
      this.emit('dot', x, y, {
        color,
        vx: Math.cos(angle) * pace,
        vy: Math.sin(angle) * pace,
        lifeMs: 260 + Math.random() * 260,
        fromScale: size * (0.6 + Math.random() * 0.6),
        toScale: 0,
        drag: 0.004,
      });
    }
  }

  ring(x: number, y: number, radius: number, color: number, lifeMs = 340): void {
    this.emit('ring', x, y, { color, lifeMs, fromScale: 0.15, toScale: radius / 58 });
  }

  glow(x: number, y: number, radius: number, color: number, lifeMs = 200): void {
    if (!getSettings().flashes) return;
    this.emit('glow', x, y, { color, lifeMs, fromScale: radius / 48, toScale: radius / 36 });
  }

  /** A drawn fireball that turns to smoke, with pieces thrown out of it. */
  explode(x: number, y: number, radius: number, debris: readonly RunFrame[] = [], pieces = 0): void {
    const size = radius / EXPLOSION_RADIUS;
    this.emit('explosion0', x, y, {
      color: 0xffffff,
      lifeMs: 300 + radius,
      fromScale: size * 0.9,
      toScale: size * 1.12,
      angle: Math.random() * Math.PI * 2,
      frames: EXPLOSION,
      must: true,
    });
    this.scatter(debris, x, y, pieces, radius * 4.5);
  }

  /** Throws broken pieces outwards. */
  scatter(frames: readonly RunFrame[], x: number, y: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random()) / count) * Math.PI * 2;
      const pace = speed * (0.45 + Math.random() * 0.75);
      const size = 0.8 + Math.random() * 0.5;
      this.emit(frames[i % frames.length]!, x, y, {
        color: 0xffffff,
        vx: Math.cos(angle) * pace,
        vy: Math.sin(angle) * pace,
        spin: (Math.random() - 0.5) * 0.03,
        lifeMs: 420 + Math.random() * 320,
        fromScale: size,
        toScale: size * 0.55,
        drag: 0.0032,
      });
    }
  }

  /** One puff that swells and drifts back with the road. */
  smoke(x: number, y: number, size: number, roadPxPerSecond: number): void {
    this.emit(SMOKE[Math.floor(Math.random() * SMOKE.length)]!, x + (Math.random() - 0.5) * 12, y, {
      color: 0xffffff,
      vx: (Math.random() - 0.5) * 36,
      vy: roadPxPerSecond * (0.4 + Math.random() * 0.2),
      spin: (Math.random() - 0.5) * 0.002,
      lifeMs: 620 + Math.random() * 240,
      fromScale: size * 0.45,
      toScale: size * 1.25,
      alpha: 0.62,
    });
  }

  /** One bullet landing. Most hits get no spark, or a full crowd's fire would hide its target. */
  spark(x: number, y: number, strong: boolean): void {
    if (Math.random() > (strong ? 0.6 : 0.35)) return;
    this.emit('dot', x + (Math.random() - 0.5) * 14, y, {
      color: 0xffffff,
      vx: (Math.random() - 0.5) * 260,
      vy: 60 + Math.random() * 160,
      lifeMs: 130,
      fromScale: strong ? 0.6 : 0.4,
      toScale: 0,
    });
  }

  /** A shot that glances off armour. */
  ricochet(x: number, y: number): void {
    const side = Math.random() < 0.5 ? -1 : 1;
    this.emit('fill', x, y, {
      color: 0xffffff,
      vx: side * (260 + Math.random() * 220),
      vy: 180 + Math.random() * 200,
      lifeMs: 170,
      fromScale: 1,
      toScale: 1,
      length: 26,
      angle: side > 0 ? 0.7 : Math.PI - 0.7,
    });
  }

  /** A jagged line of short glowing pieces. */
  bolt(fromX: number, fromY: number, toX: number, toY: number): void {
    const pieces = 7;
    let [x, y] = [fromX, fromY];
    for (let i = 1; i <= pieces; i++) {
      const wander = i === pieces ? 0 : (Math.random() - 0.5) * 60;
      const nextX = fromX + ((toX - fromX) * i) / pieces + wander;
      const nextY = fromY + ((toY - fromY) * i) / pieces;
      this.emit('fill', (x + nextX) / 2, (y + nextY) / 2, {
        color: 0xa5f3fc,
        lifeMs: 170,
        fromScale: 1,
        toScale: 1,
        length: Math.hypot(nextX - x, nextY - y),
        angle: Math.atan2(nextY - y, nextX - x),
      });
      [x, y] = [nextX, nextY];
    }
  }

  /** One straight thin line: a shot too quick to follow. */
  streak(fromX: number, fromY: number, toX: number, toY: number, color: number, lifeMs = 130): void {
    this.emit('fill', (fromX + toX) / 2, (fromY + toY) / 2, {
      color,
      lifeMs,
      fromScale: 1,
      toScale: 1,
      length: Math.hypot(toX - fromX, toY - fromY),
      angle: Math.atan2(toY - fromY, toX - fromX),
    });
  }

  /** A bar across the whole road that runs up it. */
  wave(x: number, fromY: number, toY: number, width: number, color: number, lifeMs: number): void {
    for (const lag of [0, 26, 60]) {
      this.emit('fill', x, fromY + lag, {
        color,
        vy: ((toY - fromY) * 1000) / lifeMs,
        lifeMs,
        fromScale: 1,
        toScale: 1,
        length: width,
        alpha: 0.75 - lag / 100,
        must: true,
      });
    }
  }

  /** A small sign that pops up and rises: a skull, a cross, a crosshair. */
  mark(frame: RunFrame, x: number, y: number, size: number, lifeMs: number, risePx = 0, color = 0xffffff, angle = 0): void {
    this.emit(frame, x, y, {
      color,
      vy: (-risePx * 1000) / lifeMs,
      lifeMs,
      fromScale: size,
      toScale: size * 0.8,
      angle,
      must: true,
    });
  }

  /** Something picked up on the road that flies to the car. */
  fetch(frame: RunFrame, fromX: number, fromY: number, toX: number, toY: number): void {
    const lifeMs = 460;
    this.emit(frame, fromX, fromY, {
      color: 0xffffff,
      vx: ((toX - fromX) * 1000) / lifeMs,
      vy: ((toY - fromY) * 1000) / lifeMs,
      spin: 0.012,
      lifeMs,
      fromScale: 1.1,
      toScale: 0.85,
      must: true,
    });
  }

  /** Something thrown: it swells at the top of its arc, shrinks as it comes down, and tumbles if it spins. */
  lob(frame: RunFrame, size: number, spin: number, from: Spot, to: Spot, flightMs: number): void {
    const [fromX, fromY] = from;
    const [toX, toY] = to;
    this.emit(frame, fromX, fromY, {
      color: 0xffffff,
      vx: ((toX - fromX) * 1000) / flightMs,
      vy: ((toY - fromY) * 1000) / flightMs,
      lifeMs: flightMs,
      spin,
      fromScale: size,
      toScale: size,
      arc: size * 1.2,
      must: true,
    });
  }

  /** A runner knocked out of the crowd. */
  tumble(frame: RunFrame, x: number, y: number, vx: number, vy: number, scale: number): void {
    this.emit(frame, x, y, {
      color: 0xffffff,
      vx,
      vy,
      spin: (Math.random() - 0.5) * 0.03,
      lifeMs: 420 + Math.random() * 180,
      fromScale: scale,
      toScale: scale * 0.55,
      drag: 0.003,
    });
  }

  number(x: number, y: number, text: string, color: number, size: number, lifeMs = 800, rise = 90): void {
    const label = this.labels.acquire();
    setDigits(label, text);
    label.setFontSize(size).setTint(color).setPosition(x, y).setAlpha(1).setScale(1).setVisible(true);
    this.floaters.push({ label, leftMs: lifeMs, lifeMs, rise });
  }

  /** Adds hits on the same target together and shows one number a few times a second. */
  damage(targetId: number, amount: number, x: number, y: number): void {
    if (!getSettings().damageNumbers) return;
    const entry = this.merged.get(targetId);
    if (entry === undefined) {
      this.merged.set(targetId, { amount, waitMs: MERGE_MS, x, y });
    } else {
      entry.amount += amount;
      entry.x = x;
      entry.y = y;
    }
  }

  /** 0–1. Shakes don't add up; the strongest one wins. */
  jolt(strength: number): void {
    if (!getSettings().shake) return;
    this.shake = Math.max(this.shake, Math.min(1, strength));
  }

  update(dtMs: number): void {
    this.updateParticles(dtMs);
    this.updateFloaters(dtMs);
    for (const [id, entry] of this.merged) {
      entry.waitMs -= dtMs;
      if (entry.waitMs > 0) continue;
      this.merged.delete(id);
      const side = (Math.random() - 0.5) * 50;
      this.number(entry.x + side, entry.y, String(Math.round(entry.amount)), 0xffffff, 26, 460, 46);
    }
    this.shake = Math.max(0, this.shake - dtMs * SHAKE_FADE_PER_MS);
    const reach = this.shake * this.shake * MAX_SHAKE_PX;
    this.scene.cameras.main.setScroll(
      (Math.random() * 2 - 1) * reach,
      (Math.random() * 2 - 1) * reach,
    );
  }

  /** Kicked-up sand that drifts back with the road. */
  dust(x: number, y: number, size: number, roadPxPerSecond: number, alpha: number): void {
    this.emit('puff', x, y, {
      color: this.dustColor,
      vx: (Math.random() - 0.5) * 40,
      vy: roadPxPerSecond * (0.55 + Math.random() * 0.3),
      lifeMs: 420 + Math.random() * 260,
      fromScale: size * 0.35,
      toScale: size,
      alpha,
      low: true,
    });
  }

  private emit(frame: RunFrame, x: number, y: number, look: Look): void {
    const share = picture().particles;
    if (look.must !== true && (this.particles.length >= MAX_PARTICLES * share || (share < 1 && Math.random() > share))) return;
    const pool = look.low === true ? this.dustSprites : this.sprites;
    const sprite = pool.acquire();
    sprite
      .setTexture(RUN_ART, frame)
      .setPosition(x, y)
      .setTint(look.color)
      .setRotation(look.angle ?? 0)
      .setScale(look.fromScale * ART_SCALE)
      .setAlpha(look.alpha ?? 1)
      .setVisible(true);
    const particle = this.spareParticles.pop() ?? ({} as Particle);
    particle.sprite = sprite;
    particle.pool = pool;
    particle.vx = look.vx ?? 0;
    particle.vy = look.vy ?? 0;
    particle.spin = look.spin ?? 0;
    particle.leftMs = look.lifeMs;
    particle.lifeMs = look.lifeMs;
    particle.fromScale = look.fromScale * ART_SCALE;
    particle.toScale = look.toScale * ART_SCALE;
    particle.drag = look.drag ?? 0;
    particle.arc = (look.arc ?? 0) * ART_SCALE;
    particle.strip = look.length ?? 0;
    particle.alpha = look.alpha ?? 1;
    particle.frames = look.frames ?? null;
    this.particles.push(particle);
  }

  private updateParticles(dtMs: number): void {
    let kept = 0;
    for (const p of this.particles) {
      p.leftMs -= dtMs;
      if (p.leftMs <= 0) {
        p.pool.release(p.sprite);
        this.spareParticles.push(p);
        continue;
      }
      const left = p.leftMs / p.lifeMs;
      const slow = Math.max(0, 1 - p.drag * dtMs);
      p.vx *= slow;
      p.vy *= slow;
      p.sprite.x += (p.vx * dtMs) / 1000;
      p.sprite.y += (p.vy * dtMs) / 1000;
      p.sprite.rotation += p.spin * dtMs;
      p.sprite.setAlpha(p.arc > 0 ? 1 : Math.min(1, left * 1.6) * p.alpha);
      if (p.frames !== null) {
        showFrame(p.sprite, p.frames[Math.floor((1 - left) * p.frames.length)]!);
      }
      if (p.strip > 0) p.sprite.setDisplaySize(p.strip, BOLT_WIDTH * left);
      else p.sprite.setScale(p.toScale + (p.fromScale - p.toScale) * left + p.arc * 4 * left * (1 - left));
      this.particles[kept++] = p;
    }
    this.particles.length = kept;
  }

  private updateFloaters(dtMs: number): void {
    let kept = 0;
    for (const f of this.floaters) {
      f.leftMs -= dtMs;
      if (f.leftMs <= 0) {
        this.labels.release(f.label);
        continue;
      }
      const age = 1 - f.leftMs / f.lifeMs;
      f.label.y -= (f.rise * (1 - age) * 2 * dtMs) / f.lifeMs;
      f.label.setScale(age < 0.12 ? 0.6 + (age / 0.12) * 0.6 : Math.max(1, 1.2 - (age - 0.12) * 1.4));
      f.label.setAlpha(Math.min(1, (1 - age) * 3));
      this.floaters[kept++] = f;
    }
    this.floaters.length = kept;
  }
}
