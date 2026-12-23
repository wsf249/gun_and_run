import type Phaser from 'phaser';
import type { Run } from '../../sim/run/Run';
import { ART_SCALE } from './art';
import type { Effects } from './Effects';
import { COLORS, DEPTH } from './palette';
import type { Projection } from './Projection';
import { addArt, type Sprite } from './sprites';

const RECOIL_MS = 90;
const RECOIL_PX = 7;
const FLASH_MS = 45;
const HURT_MS = 160;
const DUST_EVERY_MS = 70;

/** Where parts sit on the car, in logical pixels from its middle. */
const WHEELS = [
  { x: -33, y: -36, steers: true },
  { x: 33, y: -36, steers: true },
  { x: -34, y: 38, steers: false },
  { x: 34, y: 38, steers: false },
] as const;
const GUN_Y = -44;
const MUZZLE_Y = -78;

/** The hero car as separate parts, so it can steer, roll and recoil. */
export class CarView {
  private readonly shadow: Sprite;
  private readonly wheels: readonly Sprite[];
  private readonly body: Sprite;
  private readonly guns: Sprite[] = [];
  private readonly flashes: Sprite[] = [];
  private volleys = 0;
  private recoilMs = 0;
  private hurtMs = 0;
  private dustMs = 0;
  private lastX: number | null = null;
  /** Smoothed sideways speed, -1 to 1. */
  private turn = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly projection: Projection,
    private readonly effects: Effects,
  ) {
    this.shadow = addArt(scene, 'carShadow', DEPTH.carShadow);
    this.wheels = WHEELS.map(() => addArt(scene, 'carWheel', DEPTH.car));
    this.body = addArt(scene, 'carBody', DEPTH.car);
  }

  hurt(): void {
    this.hurtMs = HURT_MS;
  }

  update(dtMs: number, timeMs: number, roadX: number, run: Run): void {
    const speed = this.lastX === null || dtMs <= 0 ? 0 : (roadX - this.lastX) / dtMs;
    this.lastX = roadX;
    const wanted = Math.max(-1, Math.min(1, speed / 0.7));
    this.turn += (wanted - this.turn) * Math.min(1, dtMs / 70);
    if (run.guns.carVolleys !== this.volleys) {
      this.volleys = run.guns.carVolleys;
      this.recoilMs = RECOIL_MS;
    }
    this.recoilMs = Math.max(0, this.recoilMs - dtMs);
    this.hurtMs = Math.max(0, this.hurtMs - dtMs);

    const x = this.projection.x(roadX, 0);
    const y = this.projection.carY;
    const yaw = this.turn * 0.16;
    const tint = this.hurtMs > 0 ? 0xff9a9a : COLORS.white;
    const rumble = Math.sin(timeMs * 0.045) * 0.9;
    this.shadow.setPosition(x + 8, y + 10).setRotation(yaw);
    this.wheels.forEach((wheel, i) => {
      const { x: wx, y: wy, steers } = WHEELS[i]!;
      this.place(wheel, x, y, wx, wy, yaw).setRotation(yaw + (steers ? this.turn * 0.35 : 0));
    });
    // The body rolls towards the outside of the turn while the wheels stay planted.
    const roll = -this.turn * 3;
    this.body.setPosition(x + roll, y + rumble).setRotation(yaw).setTint(tint);
    this.drawGuns(x + roll, y + rumble, yaw, tint, run);
    this.kickDust(dtMs, x, y, yaw, run);
  }

  private drawGuns(x: number, y: number, yaw: number, tint: number, run: Run): void {
    const { barrels, barrelSpacing } = run.car.definition.gun;
    const count = barrels + (run.powers.tier('extra_barrel')?.barrels ?? 0);
    while (this.guns.length < count) {
      this.guns.push(addArt(this.scene, 'carGun', DEPTH.car + 0.1));
      this.flashes.push(addArt(this.scene, 'muzzle', DEPTH.car + 0.2));
    }
    const kick = RECOIL_PX * (this.recoilMs / RECOIL_MS);
    const flashing = this.recoilMs > RECOIL_MS - FLASH_MS;
    this.guns.forEach((gun, i) => {
      const gx = (i - (count - 1) / 2) * barrelSpacing;
      this.place(gun, x, y, gx, GUN_Y + kick, yaw).setRotation(yaw).setTint(tint);
      this.place(this.flashes[i]!, x, y, gx, MUZZLE_Y, yaw)
        .setRotation(yaw)
        .setScale(ART_SCALE * (0.8 + Math.random() * 0.4), ART_SCALE)
        .setVisible(flashing && isMoving(run));
    });
  }

  private kickDust(dtMs: number, x: number, y: number, yaw: number, run: Run): void {
    this.dustMs -= dtMs;
    if (this.dustMs > 0 || !isMoving(run)) return;
    this.dustMs = DUST_EVERY_MS;
    const side = Math.random() < 0.5 ? -34 : 34;
    const roadPx = (run.phase === 'charging' ? run.mode.finale.chargeSpeed : run.mode.roadSpeed) * this.projection.lengthScale;
    this.effects.dust(x + side - yaw * 58, y + 58, 1 + Math.abs(this.turn) * 0.8, roadPx);
  }

  /** Puts a part at its place on a car that is turned by `yaw`. */
  private place(part: Sprite, x: number, y: number, px: number, py: number, yaw: number): Sprite {
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
    return part.setPosition(x + px * cos - py * sin, y + px * sin + py * cos);
  }
}

/** Nothing fires or drives while cards are up or the run is over. */
function isMoving(run: Run): boolean {
  return run.phase !== 'ended' && run.cards === null;
}
