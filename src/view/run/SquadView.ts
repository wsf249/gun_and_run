import type Phaser from 'phaser';
import { ROAD_HALF_WIDTH, SOLDIER_EDGE, SQUAD_CORE_SLOTS, SQUAD_STRETCH, slotOffset, type Point } from '../../sim/geometry';
import type { Car } from '../../sim/run/Car';
import type { GainCause } from '../../sim/run/events';
import type { Run } from '../../sim/run/Run';
import type { Squad } from '../../sim/run/Squad';
import { rollMs } from '../../sound/cues';
import { ART_SCALE } from '../art/sheets';
import { CarGauge } from './CarGauge';
import { CarView } from './CarView';
import { Crowd } from './Crowd';
import type { Effects } from './Effects';
import type { Light } from '../art/looks';
import { COLORS, DEPTH } from '../art/palette';
import { lerp, type Projection } from './Projection';
import { CAR_RIGS } from '../art/rigs';
import { Stamps, addArt, addDigits, addFill, hiddenPool, setDigits, type Digits, type Sprite } from '../art/sprites';

const COUNT_SIZE = 112;
/** Below the crowd at its widest, so the number never moves up or down. */
const COUNT_BELOW_CAR = 186;
const BAR_WIDTH = 150;
const POP_MS = 260;
const HOP_PX = 16;
const CELL_SIZE = 1.75;
const CELL_WIDTH = 60;
/** The number is as teal as the cells, where a squad's is white. */
const CELL_COUNT = 0x6fe9d8;

/** The hero car, the crowd around it and the big number that says how many they are. */
export class SquadView {
  private readonly crowd: Crowd;
  readonly carView: CarView;
  private readonly gauge: CarGauge;
  private readonly aura: Sprite;
  private readonly count: Digits;
  private readonly healthBack: Sprite;
  private readonly health: Sprite;
  private readonly shield: Sprite;
  /** Stands beside the number when it counts cells rather than soldiers. */
  private readonly cell: Sprite | null;
  private carX = 0;
  private popMs = 0;
  private popColor: number = COLORS.white;
  private blow: Point = { x: 0, z: 80 };
  /** The number climbs to a gain, as long as its sound does; losses show at once. */
  private shownCount: number;
  private rollFrom = 0;
  private rollLeftMs = 0;
  private rollAllMs = 1;
  private joinFrom: 'roadside' | 'squad' = 'roadside';

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
    private readonly effects: Effects,
    run: Run,
    light: Light,
  ) {
    const { squad, car } = run;
    const soldiers = hiddenPool(() => addArt(scene, 'soldier0', DEPTH.squad));
    const shadows = hiddenPool(() => addArt(scene, 'runnerShadow', DEPTH.shadows));
    this.crowd = new Crowd(soldiers, shadows, projection, {
      cycles: [['soldier0', 'soldier1', 'soldier2', 'soldier3']],
      light,
      depth: DEPTH.squad,
      depthAhead: DEPTH.squadAhead,
      stretch: SQUAD_STRETCH,
      flashes: new Stamps(scene, 'muzzleRifle', DEPTH.squad + 0.5),
      placeOf: (slot) => slotOffset(slot, SQUAD_CORE_SLOTS),
      roadLimit: SOLDIER_EDGE,
    });
    this.shownCount = squad.count;
    this.crowd.grow(squad.soldiers, car.x, null);
    this.aura = addArt(scene, 'glow', DEPTH.marks).setTint(COLORS.playerLight).setVisible(false);
    this.carView = new CarView(scene, CAR_RIGS[car.definition.id], effects, light);
    this.gauge = new CarGauge(scene, run);
    this.cell = squad.onFoot ? null : addArt(scene, 'cell', DEPTH.labels).setScale(ART_SCALE * CELL_SIZE);
    this.count = addDigits(scene, COUNT_SIZE, DEPTH.labels);
    this.healthBack = addFill(scene, COLORS.ink, DEPTH.labels);
    this.health = addFill(scene, COLORS.player, DEPTH.labels);
    this.shield = addFill(scene, COLORS.white, DEPTH.labels);
  }

  /** `turned` is what the gate did, so doubling looks like splitting and adds run in. */
  joined(count: number, cause: GainCause, multiplied: boolean): void {
    this.joinFrom = cause === 'field_medic' || multiplied ? 'squad' : 'roadside';
    this.pop(COLORS.goodLight);
    this.rollLeftMs = this.rollAllMs = rollMs(count);
    this.rollFrom = this.shownCount;
  }

  lost(x: number, z: number): void {
    this.blow = { x, z };
    this.rollLeftMs = 0;
    this.pop(COLORS.enemyLight);
  }

  fired(soldier: number): void {
    this.crowd.fired(soldier);
  }

  /** See `Crowd.strayOf`. */
  strayOf(soldier: number, z: number): number {
    return this.crowd.strayOf(soldier, this.carX, z);
  }

  hurt(): void {
    this.carView.hurt();
  }

  wreck(): void {
    this.carView.wreck();
  }

  update(dtMs: number, timeMs: number, alpha: number, run: Run): void {
    const { car, squad } = run;
    const x = lerp(car.prevX, car.x, alpha);
    this.carX = x;
    this.matchCount(squad.soldiers, x);
    const { result } = run;
    // Nobody runs on the spot once it is over; a win is worth a few hops.
    const hop = result?.won === true ? Math.abs(Math.sin(timeMs * 0.011)) * HOP_PX : 0;
    this.crowd.update(dtMs, timeMs, x, 0, result === null, hop);
    const { barrelSpacing } = car.definition.gun;
    this.carView.update(dtMs, timeMs, {
      x: this.projection.x(x, 0),
      y: this.projection.carY,
      barrels: run.guns.shotsPerVolley,
      barrelSpacing,
      volleys: run.guns.carVolleys,
      gunSpeed: run.rule.fireRate,
      health: car.health / car.maxHealth,
      // Nothing fires or drives while cards are up or the run is over.
      driving: run.phase !== 'ended' && run.cards === null,
      roadPxPerSecond: run.roadSpeed * this.projection.lengthScale,
    });
    this.gauge.update(dtMs, timeMs, this.projection.x(x, 0), this.projection.carY, run);
    this.drawAura(timeMs, x, squad);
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
      this.crowd.shrink(count, this.blow.x, this.blow.z, (fx, fz, frame) => {
        const away = fx - this.blow.x;
        this.effects.tumble(
          frame,
          this.projection.x(fx, fz),
          this.projection.y(fz),
          away * 3 + (Math.random() - 0.5) * 260,
          140 + Math.random() * 260,
          1,
        );
      });
    }
  }

  private roll(dtMs: number, count: number): void {
    this.rollLeftMs = Math.max(0, this.rollLeftMs - dtMs);
    const from = Math.min(this.rollFrom, count);
    const next = Math.round(count - (count - from) * (this.rollLeftMs / this.rollAllMs));
    if (next > this.shownCount) this.pop(COLORS.goodLight);
    this.shownCount = next;
  }

  private drawAura(timeMs: number, x: number, squad: Squad): void {
    const overdrive = squad.overdriveMs > 0;
    this.aura
      .setVisible(overdrive)
      .setPosition(this.projection.x(x, 0), this.projection.carY)
      .setScale(ART_SCALE * (3.4 + Math.sin(timeMs * 0.02) * 0.25))
      .setAlpha(0.55);
  }

  private drawNumbers(dtMs: number, x: number, car: Car, squad: Squad): void {
    this.popMs = Math.max(0, this.popMs - dtMs);
    this.roll(dtMs, squad.count);
    const pop = this.popMs / POP_MS;
    const y = this.projection.y(0) + COUNT_BELOW_CAR;
    // Kept clear of the screen edges even with two digits at full pop, and with the cell beside them.
    const margin = this.cell === null ? 100 : 100 + CELL_WIDTH;
    const labelX = Math.max(margin, Math.min(this.projection.centerX * 2 - margin, this.projection.x(x, 0)));
    setDigits(this.count, String(this.shownCount));
    this.count
      .setPosition(labelX, y)
      .setScale(1 + 0.35 * pop)
      .setTint(pop > 0.15 ? this.popColor : this.cell === null ? COLORS.white : CELL_COUNT);
    if (this.cell !== null) {
      // The icon and the number are centred together.
      const half = CELL_WIDTH / 2;
      this.count.x += half;
      this.cell.setPosition(labelX - this.count.width / 2 - 4, y).setScale(ART_SCALE * CELL_SIZE * (1 + 0.2 * pop));
    }
    const share = car.health / car.maxHealth;
    this.healthBack.setPosition(labelX, y + 62).setDisplaySize(BAR_WIDTH + 8, 20);
    this.health
      .setPosition(labelX - (BAR_WIDTH * (1 - share)) / 2, y + 62)
      .setDisplaySize(Math.max(1, BAR_WIDTH * share), 12)
      .setTint(share > 0.35 ? COLORS.player : COLORS.bad);
    const shielded = Math.min(1, car.shield / car.maxHealth);
    this.shield
      .setVisible(shielded > 0)
      .setPosition(labelX - (BAR_WIDTH * (1 - shielded)) / 2, y + 58)
      .setDisplaySize(Math.max(1, BAR_WIDTH * shielded), 5);
  }
}
