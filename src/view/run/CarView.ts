import type Phaser from 'phaser';
import { getSettings } from '../../save/session';
import { ART_SCALE, type RunFrame } from '../art/sheets';
import type { Effects } from './Effects';
import type { Light } from '../art/looks';
import { COLORS, DEPTH } from '../art/palette';
import type { CarRig } from '../art/rigs';
import { addArt, castShadow, type Sprite } from '../art/sprites';

const RECOIL_MS = 90;
const FLASH_MS = 45;
const HURT_MS = 160;
const DUST_EVERY_MS = 70;
/** Shares of full health below which the car smokes, and then burns. */
const SMOKE_BELOW = 0.5;
const FIRE_BELOW = 0.25;
const SMOKE_EVERY_MS = 130;
/** What is left of a car: turned this far, in radians, and charred. */
const WRECK_SLEW = 0.42;
const WRECK_TINT = 0x6b5c5b;
const FLAMES: readonly RunFrame[] = ['fire0', 'fire1', 'fire2', 'fire3'];
const FLAME_MS = 85;
/** Gun frames per second at full fire. */
const SPIN_FPS = 24;
/** The beams are drawn at half size. */
const BEAM_SCALE = ART_SCALE * 2;

/** All a car's picture depends on. The run fills it in; a menu can make one up. */
export interface CarPose {
  /** Middle of the car on the screen. */
  readonly x: number;
  readonly y: number;
  readonly barrels: number;
  readonly barrelSpacing: number;
  /** Counts up with every shot. */
  readonly volleys: number;
  /** 0 to 1: how fast a spinning gun turns while it fires. */
  readonly gunSpeed: number;
  /** 0 to 1. */
  readonly health: number;
  /** Off while a panel is up: no dust, no flashes. */
  readonly driving: boolean;
  readonly roadPxPerSecond: number;
}

/** A hero car as separate parts, so it can steer, roll and recoil. What goes where is in its rig. */
export class CarView {
  private readonly shadow: Sprite;
  private readonly wheels: readonly Sprite[];
  private readonly body: Sprite;
  private readonly beams: Sprite;
  private readonly flames: readonly Sprite[];
  private readonly guns: Sprite[] = [];
  private readonly flashes: Sprite[] = [];
  private volleys = 0;
  private recoilMs = 0;
  private hurtMs = 0;
  private dustMs = 0;
  private smokeMs = 0;
  private spin = 0;
  private lastX: number | null = null;
  private silhouette = false;
  private wrecked = false;
  private slew = 0;
  /** Smoothed sideways speed, -1 to 1. */
  private turn = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly rig: CarRig,
    private readonly effects: Effects,
    private readonly light: Light,
    private readonly scale = 1,
  ) {
    this.shadow = addArt(scene, rig.shadow, DEPTH.shadows);
    this.beams = addArt(scene, 'beams', DEPTH.beams)
      .setOrigin(0.5, 1)
      .setScale(BEAM_SCALE * scale)
      .setTint(0xfff3d0)
      .setVisible(light.headlights);
    this.wheels = rig.wheels.map(({ frame }) => addArt(scene, frame, DEPTH.car).setScale(ART_SCALE * scale));
    this.body = addArt(scene, rig.body, DEPTH.car).setScale(ART_SCALE * scale);
    this.flames = [-9, 9].map((dx) =>
      addArt(scene, 'fire0', DEPTH.car + 0.3).setScale(ART_SCALE * scale * (dx < 0 ? 0.9 : 0.65)).setVisible(false),
    );
  }

  /** Bolts something onto the car as it is drawn right now; offsets are like those in the rig. */
  mount(part: Sprite, x: number, y: number, turn = 0): Sprite {
    const { body } = this;
    return this.place(part, body.x, body.y, x, y, body.rotation).setRotation(body.rotation + turn);
  }

  /** Only its outline, for a car that is still to be won. */
  hide(): void {
    this.silhouette = true;
  }

  destroy(): void {
    for (const part of [this.shadow, this.beams, this.body, ...this.wheels, ...this.flames, ...this.guns, ...this.flashes]) part.destroy();
  }

  /** Burnt out and slewed round, for good. */
  wreck(): void {
    this.wrecked = true;
  }

  hurt(): void {
    this.hurtMs = HURT_MS;
  }

  update(dtMs: number, timeMs: number, pose: CarPose): void {
    const speed = this.lastX === null || dtMs <= 0 ? 0 : (pose.x - this.lastX) / dtMs;
    this.lastX = pose.x;
    const wanted = Math.max(-1, Math.min(1, speed / 0.7));
    this.turn += (wanted - this.turn) * Math.min(1, dtMs / 70);
    if (pose.volleys !== this.volleys) {
      this.volleys = pose.volleys;
      this.recoilMs = RECOIL_MS;
    }
    this.recoilMs = Math.max(0, this.recoilMs - dtMs);
    this.hurtMs = Math.max(0, this.hurtMs - dtMs);

    const { rig, light, scale } = this;
    const { x, y } = pose;
    if (this.wrecked) this.slew += (WRECK_SLEW - this.slew) * Math.min(1, dtMs / 160);
    const yaw = this.turn * 0.16 + this.slew;
    const tint = this.wrecked ? WRECK_TINT : this.hurtMs > 0 ? 0xff9a9a : COLORS.white;
    const rumble = this.wrecked ? 0 : Math.sin(timeMs * 0.045) * 0.9;
    castShadow(this.shadow, x, y, light, scale).setRotation(yaw);
    this.wheels.forEach((wheel, i) => {
      const part = rig.wheels[i]!;
      this.place(wheel, x, y, part.x, part.y, yaw).setRotation(yaw + (part.steers ? this.turn * 0.35 : 0));
    });
    // The body rolls towards the outside of the turn while the wheels stay planted.
    const roll = -this.turn * 3 * scale;
    this.body.setPosition(x + roll, y + rumble).setRotation(yaw).setTint(tint);
    this.place(this.beams, x, y, 0, -rig.nose, yaw).setRotation(yaw);
    this.drawGuns(dtMs, x + roll, y + rumble, yaw, tint, pose);
    this.drawDamage(dtMs, timeMs, x + roll, y + rumble, yaw, pose);
    this.kickDust(dtMs, x, y, yaw, pose);
    if (!this.silhouette) return;
    for (const part of [this.body, ...this.wheels, ...this.guns]) part.setTint(COLORS.shadow);
    this.beams.setVisible(false);
  }

  private drawGuns(dtMs: number, x: number, y: number, yaw: number, tint: number, pose: CarPose): void {
    const { gun } = this.rig;
    const { barrels } = pose;
    const guns = gun.perBarrel ? barrels : 1;
    while (this.guns.length < guns) this.guns.push(addArt(this.scene, gun.frames[0]!, DEPTH.car + 0.1));
    const flashes = gun.flashPerShot ? barrels : 1;
    while (this.flashes.length < flashes) this.flashes.push(addArt(this.scene, gun.flash, DEPTH.car + 0.2));
    const kick = gun.recoil * (this.recoilMs / RECOIL_MS);
    const flashing = this.recoilMs > RECOIL_MS - FLASH_MS && pose.driving && getSettings().flashes;
    if (this.recoilMs > 0) this.spin += (dtMs * SPIN_FPS * pose.gunSpeed) / 1000;
    const frame = gun.frames[Math.floor(this.spin) % gun.frames.length]!;
    const across = (i: number, count: number): number => (i - (count - 1) / 2) * pose.barrelSpacing;
    this.guns.forEach((sprite, i) => {
      this.place(sprite, x, y, across(i, guns), gun.y + kick, yaw)
        .setFrame(frame, false, false)
        .setScale(ART_SCALE * this.scale)
        .setRotation(yaw)
        .setTint(tint);
    });
    this.flashes.forEach((flash, i) => {
      const size = ART_SCALE * this.scale;
      this.place(flash, x, y, across(i, flashes), gun.muzzleY, yaw)
        .setRotation(yaw)
        .setScale(size * (0.8 + Math.random() * 0.4), size)
        .setVisible(flashing);
    });
  }

  private drawDamage(dtMs: number, timeMs: number, x: number, y: number, yaw: number, pose: CarPose): void {
    const { engine } = this.rig;
    const burning = pose.health < FIRE_BELOW || this.wrecked;
    this.flames.forEach((flame, i) => {
      const frame = FLAMES[(Math.floor(timeMs / FLAME_MS) + i * 2) % FLAMES.length]!;
      this.place(flame, x, y, engine.x + (i === 0 ? -9 : 10), engine.y - 10 + i * 8, yaw).setFrame(frame, false, false).setVisible(burning);
    });
    this.smokeMs -= dtMs;
    if (pose.health >= SMOKE_BELOW || !(pose.driving || this.wrecked) || this.smokeMs > 0) return;
    this.smokeMs = burning ? SMOKE_EVERY_MS * 0.6 : SMOKE_EVERY_MS;
    this.effects.smoke(x + engine.x * this.scale, y + engine.y * this.scale, (burning ? 1.15 : 0.85) * this.scale, pose.roadPxPerSecond);
  }

  private kickDust(dtMs: number, x: number, y: number, yaw: number, pose: CarPose): void {
    this.dustMs -= dtMs;
    if (this.dustMs > 0 || !pose.driving) return;
    this.dustMs = DUST_EVERY_MS;
    const { dust } = this.rig;
    const side = Math.random() < 0.5 ? -dust.x : dust.x;
    this.effects.dust(
      x + (side - yaw * dust.y) * this.scale,
      y + dust.y * this.scale,
      (1 + Math.abs(this.turn) * 0.8) * this.scale,
      pose.roadPxPerSecond,
      this.light.headlights ? 0.16 : 0.3,
    );
  }

  /** Puts a part at its place on a car that is turned by `yaw`. */
  private place(part: Sprite, x: number, y: number, px: number, py: number, yaw: number): Sprite {
    const [cos, sin] = [Math.cos(yaw) * this.scale, Math.sin(yaw) * this.scale];
    return part.setPosition(x + px * cos - py * sin, y + px * sin + py * cos);
  }
}
