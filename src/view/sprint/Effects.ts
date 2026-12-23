import type Phaser from 'phaser';
import type { ObjectPool } from '../../util/ObjectPool';
import { ART, ART_SCALE, type ArtFrame } from './art';
import { DEPTH } from './palette';
import { SHEET, type Frame } from './sheet';
import { addDigits, addSprite, hiddenPool, setDigits, type Digits, type Sprite } from './sprites';

interface Particle {
  sprite: Sprite;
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
  /** For bolts: a thin strip of this length at this angle. */
  readonly length?: number;
  readonly angle?: number;
  readonly alpha?: number;
  readonly depth?: number;
}

const BOLT_WIDTH = 7;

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
  private readonly labels: ObjectPool<Digits>;
  private readonly merged = new Map<number, MergedDamage>();
  private shake = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.sprites = hiddenPool(() => addSprite(scene, 'dot', DEPTH.effects));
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
    this.emit('glow', x, y, { color, lifeMs, fromScale: radius / 48, toScale: radius / 36 });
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

  /** A shell that swells at the top of its arc and shrinks as it comes down. */
  lob(fromX: number, fromY: number, toX: number, toY: number, flightMs: number): void {
    this.emit('dot', fromX, fromY, {
      color: 0x2dd4bf,
      vx: ((toX - fromX) * 1000) / flightMs,
      vy: ((toY - fromY) * 1000) / flightMs,
      lifeMs: flightMs,
      fromScale: 0.7,
      toScale: 0.7,
      arc: 0.9,
    });
  }

  /** A runner knocked out of the crowd. */
  tumble(frame: ArtFrame, x: number, y: number, vx: number, vy: number, scale: number): void {
    this.emitFrom(ART, frame, x, y, {
      color: 0xffffff,
      vx,
      vy,
      spin: (Math.random() - 0.5) * 0.03,
      lifeMs: 420 + Math.random() * 180,
      fromScale: scale * ART_SCALE,
      toScale: scale * ART_SCALE * 0.55,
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
  dust(x: number, y: number, size: number, roadPxPerSecond: number): void {
    this.emitFrom(ART, 'puff', x, y, {
      color: 0xd9b98c,
      vx: (Math.random() - 0.5) * 40,
      vy: roadPxPerSecond * (0.55 + Math.random() * 0.3),
      lifeMs: 420 + Math.random() * 260,
      fromScale: size * 0.35 * ART_SCALE,
      toScale: size * ART_SCALE,
      alpha: 0.3,
      depth: DEPTH.dust,
    });
  }

  private emit(frame: Frame, x: number, y: number, look: Look): void {
    this.emitFrom(SHEET, frame, x, y, look);
  }

  private emitFrom(texture: string, frame: string, x: number, y: number, look: Look): void {
    if (this.particles.length >= MAX_PARTICLES) return;
    const sprite = this.sprites.acquire();
    sprite
      .setTexture(texture, frame)
      .setDepth(look.depth ?? DEPTH.effects)
      .setPosition(x, y)
      .setTint(look.color)
      .setRotation(look.angle ?? 0)
      .setScale(look.fromScale)
      .setAlpha(look.alpha ?? 1)
      .setVisible(true);
    const particle = this.spareParticles.pop() ?? ({} as Particle);
    particle.sprite = sprite;
    particle.vx = look.vx ?? 0;
    particle.vy = look.vy ?? 0;
    particle.spin = look.spin ?? 0;
    particle.leftMs = look.lifeMs;
    particle.lifeMs = look.lifeMs;
    particle.fromScale = look.fromScale;
    particle.toScale = look.toScale;
    particle.drag = look.drag ?? 0;
    particle.arc = look.arc ?? 0;
    particle.strip = look.length ?? 0;
    particle.alpha = look.alpha ?? 1;
    this.particles.push(particle);
  }

  private updateParticles(dtMs: number): void {
    let kept = 0;
    for (const p of this.particles) {
      p.leftMs -= dtMs;
      if (p.leftMs <= 0) {
        this.sprites.release(p.sprite);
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
