import Phaser from 'phaser';
import { getCar, hasSoldiers, type CarId } from '../../sim/content/cars';
import { ROAD_HALF_WIDTH, SQUAD_CORE_SLOTS, slotOffset, type Point } from '../../sim/geometry';
import type { LookId } from '../../sim/modes/types';
import { LOOKS, type RoadLook } from '../art/looks';
import { DEPTH } from '../art/palette';
import { CAR_RIGS } from '../art/rigs';
import { ART_SCALE } from '../art/sheets';
import { addArt, hiddenPool, type Sprite } from '../art/sprites';
import { LOGICAL_WIDTH } from '../layout';
import { fingerX } from '../viewport';
import { CarView } from '../run/CarView';
import { Crowd } from '../run/Crowd';
import { Effects } from '../run/Effects';
import { Projection } from '../run/Projection';
import { RoadView } from '../run/RoadView';
import { Weather } from '../run/Weather';

const ROAD_SPEED = 235;
/** The car and its squad are seen from closer by than the road. */
const CLOSE_UP = 1.75;
const ROAD_ZOOM = 0.92;
const OUT_MS = 130;
const IN_MS = 230;
/** How much of a swipe the car follows, and how far it has to go to change cars. */
const GIVE = 0.6;
const SWIPE = 70;

/** Between the side of a car and the middle of whoever runs next to it. */
const SHOULDER = 9;

export interface CarStageOptions {
  readonly look: LookId;
  /** Where the car drives, down the screen. */
  readonly y: number;
  readonly soldiers: number;
}

/** The spots of the usual spiral that are not on the car. */
function placesAround(id: CarId, count: number): readonly Point[] {
  const { nose, dust } = CAR_RIGS[id];
  const reach = getCar(id).halfWidth + SHOULDER;
  const places: Point[] = [];
  for (let slot = 0; places.length < count; slot++) {
    const spot = slotOffset(slot, SQUAD_CORE_SLOTS);
    if (Math.abs(spot.x) > reach || spot.z > nose + SHOULDER || spot.z < -dust.y - SHOULDER) places.push(spot);
  }
  return places;
}

/** A hero car on the move with its squad around it, for menus. Nothing here follows any rules. */
export class CarStage {
  private readonly road: RoadView;
  private readonly weather: Weather;
  private readonly effects: Effects;
  private readonly crowd: Crowd;
  private readonly look: RoadLook;
  /** Round the car on show, however long it is: up close nobody may stand on the roof. */
  private places: readonly Point[] = [];
  private car: CarView | null = null;
  private id: CarId | null = null;
  /** Sideways, while cars change places or a thumb pulls at it. */
  private readonly offset = { x: 0 };
  private readonly lock: Sprite;
  private timeMs = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: CarStageOptions,
  ) {
    const { look, y } = options;
    this.look = LOOKS[look];
    this.road = new RoadView(scene, new Projection(y, ROAD_ZOOM), look);
    this.weather = new Weather(scene, this.look);
    this.lock = addArt(scene, 'ui_lock', DEPTH.gear).setScale(ART_SCALE * 1.5).setY(y);
    this.effects = new Effects(scene, this.look.dust);
    this.crowd = new Crowd(
      hiddenPool(() => addArt(scene, 'soldier0', DEPTH.squad)),
      hiddenPool(() => addArt(scene, 'runnerShadow', DEPTH.shadows)),
      new Projection(y, CLOSE_UP),
      {
        cycles: [['soldier0', 'soldier1', 'soldier2', 'soldier3']],
        light: this.look.light,
        depth: DEPTH.squad,
        depthAhead: DEPTH.squadAhead,
        coreSlots: SQUAD_CORE_SLOTS,
        placeOf: (slot) => this.places[slot] ?? { x: 0, z: 0 },
        roadLimit: ROAD_HALF_WIDTH,
      },
    );
  }

  /** `from` is the side the new car comes in from: -1 left, 1 right, 0 for simply there. */
  show(id: CarId, locked: boolean, from: -1 | 0 | 1 = 0): void {
    const { tweens } = this.scene;
    tweens.killTweensOf(this.offset);
    const first = this.car === null;
    const swap = (): void => {
      this.car?.destroy();
      this.car = new CarView(this.scene, CAR_RIGS[id], this.effects, this.look.light, CLOSE_UP);
      if (locked) this.car.hide();
      this.lock.setVisible(locked);
      this.id = id;
      this.places = placesAround(id, this.options.soldiers);
      this.crowd.lineUp();
      this.gather(hasSoldiers(getCar(id)) && !locked ? this.options.soldiers : 0, first);
      this.offset.x = from * LOGICAL_WIDTH;
      tweens.add({ targets: this.offset, x: 0, duration: IN_MS, ease: 'Back.easeOut', easeParams: [1.1] });
    };
    if (from === 0 || this.car === null) swap();
    else tweens.add({ targets: this.offset, x: -from * LOGICAL_WIDTH, duration: OUT_MS, ease: 'Quad.easeIn', onComplete: swap });
  }

  /** Lets a thumb pull the car to the side; calls back once a swipe has gone far enough. */
  swipeable(top: number, bottom: number, onSwipe: (direction: -1 | 1) => void): void {
    const zone = this.scene.add.zone(LOGICAL_WIDTH / 2, (top + bottom) / 2, LOGICAL_WIDTH, bottom - top).setInteractive();
    let start: { readonly id: number; readonly x: number } | null = null;
    zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      start = { id: pointer.id, x: fingerX(pointer) };
    });
    this.scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== start?.id) return;
      this.scene.tweens.killTweensOf(this.offset);
      this.offset.x = (fingerX(pointer) - start.x) * GIVE;
    });
    const release = (pointer: Phaser.Input.Pointer): void => {
      if (pointer.id !== start?.id) return;
      const moved = fingerX(pointer) - start.x;
      start = null;
      if (Math.abs(moved) > SWIPE) onSwipe(moved < 0 ? 1 : -1);
      else if (moved !== 0) this.scene.tweens.add({ targets: this.offset, x: 0, duration: 160, ease: 'Quad.easeOut' });
    };
    this.scene.input.on('pointerup', release);
    this.scene.input.on('pointerupoutside', release);
  }

  update(dtMs: number): void {
    this.timeMs += dtMs;
    const { timeMs } = this;
    this.road.update((timeMs / 1000) * ROAD_SPEED, timeMs);
    this.weather.update(dtMs, timeMs);
    this.crowd.update(dtMs, timeMs, 0, 0, true);
    if (this.car !== null && this.id !== null) {
      const { barrels, barrelSpacing } = getCar(this.id).gun;
      this.car.update(dtMs, timeMs, {
        x: LOGICAL_WIDTH / 2 + this.offset.x + Math.sin(timeMs / 900) * 7,
        y: this.options.y + Math.sin(timeMs / 1300) * 5,
        barrels,
        barrelSpacing,
        volleys: 0,
        gunSpeed: 0,
        health: 1,
        driving: true,
        roadPxPerSecond: ROAD_SPEED * ROAD_ZOOM,
      });
    }
    this.lock.setX(LOGICAL_WIDTH / 2 + this.offset.x);
    this.effects.update(dtMs);
  }

  private gather(count: number, alreadyThere: boolean): void {
    if (count > this.crowd.count) this.crowd.grow(count, 0, alreadyThere ? null : (i) => ({ x: (i % 2 === 0 ? -1 : 1) * 260, z: -60 - (i % 5) * 30 }));
    else this.crowd.shrink(count, 0, 0, () => {});
  }
}
