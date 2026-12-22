import type Phaser from 'phaser';
import { ROAD_HALF_WIDTH, SQUAD_CORE_SLOTS, type Point } from '../../sim/geometry';
import type { Car } from '../../sim/run/Car';
import type { GainCause } from '../../sim/run/events';
import type { Squad } from '../../sim/run/Squad';
import { Crowd } from './Crowd';
import type { Effects } from './Effects';
import { COLORS, DEPTH } from './palette';
import { lerp, type Projection } from './Projection';
import { addDigits, addFill, addSprite, hiddenPool, setDigits, type Digits, type Sprite } from './sprites';

const COUNT_SIZE = 112;
/** Below the crowd at its widest, so the number never moves up or down. */
const COUNT_BELOW_CAR = 172;
const BAR_WIDTH = 150;
const POP_MS = 260;
const RECOIL_MS = 70;

/** The hero car, the crowd around it and the big number that says how many they are. */
export class SquadView {
  private readonly crowd: Crowd;
  private readonly body: Sprite;
  private readonly aura: Sprite;
  private readonly count: Digits;
  private readonly healthBack: Sprite;
  private readonly health: Sprite;
  private popMs = 0;
  private popColor: number = COLORS.white;
  private recoilMs = 0;
  private hurtMs = 0;
  private blow: Point = { x: 0, z: 80 };
  private joinFrom: 'roadside' | 'squad' = 'roadside';
  private lean = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
    private readonly effects: Effects,
    squad: Squad,
    car: Car,
  ) {
    const soldiers = hiddenPool(() => addSprite(scene, 'soldier0', DEPTH.squad));
    this.crowd = new Crowd(soldiers, projection, {
      frames: ['soldier0', 'soldier1'],
      coreSlots: SQUAD_CORE_SLOTS,
      roadLimit: ROAD_HALF_WIDTH - 8,
    });
    this.crowd.grow(squad.count, car.x, null);
    this.aura = addSprite(scene, 'glow', DEPTH.marks).setTint(COLORS.playerLight).setVisible(false);
    this.body = addSprite(scene, 'car', DEPTH.car);
    this.count = addDigits(scene, COUNT_SIZE, DEPTH.labels);
    this.healthBack = addFill(scene, COLORS.ink, DEPTH.labels);
    this.health = addFill(scene, COLORS.player, DEPTH.labels);
  }

  /** `turned` is what the gate did, so doubling looks like splitting and adds run in. */
  joined(cause: GainCause, multiplied: boolean): void {
    this.joinFrom = cause === 'field_medic' || multiplied ? 'squad' : 'roadside';
    this.pop(COLORS.goodLight);
  }

  lost(x: number, z: number): void {
    this.blow = { x, z };
    this.pop(COLORS.enemyLight);
  }

  shot(): void {
    this.recoilMs = RECOIL_MS;
  }

  hurt(): void {
    this.hurtMs = 160;
  }

  update(dtMs: number, timeMs: number, alpha: number, car: Car, squad: Squad): void {
    const x = lerp(car.prevX, car.x, alpha);
    this.matchCount(squad.count, x);
    this.crowd.update(dtMs, timeMs, x, 0, true);
    this.drawCar(dtMs, timeMs, x, car, squad);
    this.drawNumbers(dtMs, x, car, squad);
  }

  private pop(color: number): void {
    this.popMs = POP_MS;
    this.popColor = color;
  }

  private matchCount(count: number, x: number): void {
    if (count > this.crowd.count) {
      const doubled = this.joinFrom === 'squad';
      this.crowd.grow(count, x, (index) =>
        doubled
          ? { x: (Math.random() - 0.5) * 60, z: (Math.random() - 0.5) * 60 }
          : { x: (index % 2 === 0 ? -1 : 1) * (ROAD_HALF_WIDTH + 20) - x, z: -40 - (index % 9) * 34 },
      );
    } else if (count < this.crowd.count) {
      this.crowd.shrink(count, this.blow.x, this.blow.z, (fx, fz) => {
        const away = fx - this.blow.x;
        this.effects.tumble(
          'soldier0',
          this.projection.x(fx, fz),
          this.projection.y(fz),
          away * 3 + (Math.random() - 0.5) * 260,
          140 + Math.random() * 260,
          1,
        );
      });
    }
  }

  private drawCar(dtMs: number, timeMs: number, x: number, car: Car, squad: Squad): void {
    this.recoilMs = Math.max(0, this.recoilMs - dtMs);
    this.hurtMs = Math.max(0, this.hurtMs - dtMs);
    const turn = Math.max(-0.3, Math.min(0.3, (car.x - car.prevX) * 0.02));
    this.lean += (turn - this.lean) * Math.min(1, dtMs / 60);
    const bounce = Math.sin(timeMs * 0.03) * 1.2;
    const [px, py] = [this.projection.x(x, 0), this.projection.y(0)];
    this.body
      .setPosition(px, py + bounce + 5 * (this.recoilMs / RECOIL_MS))
      .setRotation(this.lean)
      .setTint(this.hurtMs > 0 ? 0xff9a9a : COLORS.white);
    const overdrive = squad.overdriveMs > 0;
    this.aura
      .setVisible(overdrive)
      .setPosition(px, py)
      .setScale(3.4 + Math.sin(timeMs * 0.02) * 0.25)
      .setAlpha(0.55);
  }

  private drawNumbers(dtMs: number, x: number, car: Car, squad: Squad): void {
    this.popMs = Math.max(0, this.popMs - dtMs);
    const pop = this.popMs / POP_MS;
    const y = this.projection.y(0) + COUNT_BELOW_CAR;
    // Kept clear of the screen edges even with two digits at full pop.
    const labelX = Math.max(100, Math.min(this.projection.centerX * 2 - 100, this.projection.x(x, 0)));
    setDigits(this.count, String(squad.count));
    this.count
      .setPosition(labelX, y)
      .setScale(1 + 0.35 * pop)
      .setTint(pop > 0.15 ? this.popColor : COLORS.white);
    const share = car.health / car.maxHealth;
    this.healthBack.setPosition(labelX, y + 62).setDisplaySize(BAR_WIDTH + 8, 20);
    this.health
      .setPosition(labelX - (BAR_WIDTH * (1 - share)) / 2, y + 62)
      .setDisplaySize(Math.max(1, BAR_WIDTH * share), 12)
      .setTint(share > 0.35 ? COLORS.player : COLORS.bad);
  }
}
