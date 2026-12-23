import type Phaser from 'phaser';
import { BOMBER, DRUM_TRUCK } from '../../sim/content/enemies';
import type { VehicleKind } from '../../sim/content/enemies';
import type { Bomber } from '../../sim/run/enemies/Bombers';
import type { ChainCar } from '../../sim/run/enemies/ChainPairs';
import type { DrumTruck } from '../../sim/run/enemies/DrumTrucks';
import type { Rammer } from '../../sim/run/enemies/Rammers';
import type { ShieldTruck } from '../../sim/run/enemies/ShieldTrucks';
import type { Run } from '../../sim/run/Run';
import type { Target } from '../../sim/run/Targets';
import { ART_SCALE } from '../art/sheets';
import type { Light } from '../art/looks';
import { COLORS, DEPTH } from '../art/palette';
import { FLASH_MS, KNOCK_PX, Parts, pooledViews, type Frame } from './parts';
import { lerp, type Projection } from './Projection';
import { BOMBER_ARM, CHAIN, ENEMY_RIGS } from '../art/rigs';
import { Stamps, addArt, addFill, castShadow, type KeyedViews, type Sprite } from '../art/sprites';

const BAR_WIDTH = 92;
/** The beams are drawn at half size, and an enemy's are shorter than yours. */
const BEAM_SCALE = ART_SCALE * 1.5;
/** How far a truck swings round to change lanes, in radians. */
const YAW = 0.62;
const ARM_BACK_MS = 420;

/** Shadow, headlights, body, whatever is mounted on it, and a health bar above. */
class VehicleView extends Parts {
  constructor(
    readonly shadow: Sprite,
    readonly beams: Sprite,
    readonly body: Sprite,
    readonly mounted: readonly Sprite[],
    readonly barBack: Sprite,
    readonly bar: Sprite,
  ) {
    super([shadow, beams, body, ...mounted, barBack, bar]);
  }
}

interface Pose {
  readonly yaw?: number;
  readonly shiver?: number;
  /** Share of the bar that is filled, and whether it is armour rather than health. */
  readonly bar?: number;
  readonly armored?: boolean;
}

/** Everything the raiders drive, apart from their bosses. */
export class VehicleViews {
  private readonly views: {
    readonly rammer: KeyedViews<Rammer, VehicleView>;
    readonly shieldTruck: KeyedViews<ShieldTruck, VehicleView>;
    readonly chainCar: KeyedViews<ChainCar, VehicleView>;
    readonly bomber: KeyedViews<Bomber, VehicleView>;
    readonly drumTruck: KeyedViews<DrumTruck, VehicleView>;
  };
  private readonly chain: Stamps;
  private frame: Frame = { dtMs: 0, timeMs: 0, alpha: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly projection: Projection,
    private readonly light: Light,
  ) {
    this.chain = new Stamps(scene, 'chainLink', DEPTH.vehicle + 0.2);
    const views = <T extends Target>(kind: VehicleKind, draw: (view: VehicleView, target: T) => void): KeyedViews<T, VehicleView> =>
      pooledViews<T, VehicleView>(() => this.create(kind), draw);
    this.views = {
      rammer: views('rammer', (view, rammer: Rammer) => {
        const shiver = rammer.warnMs > 0 ? Math.sin(this.frame.timeMs * 0.09) * 3 : 0;
        this.place('rammer', view, rammer, { shiver });
      }),
      shieldTruck: views('shieldTruck', (view, truck: ShieldTruck) => this.drawShieldTruck(view, truck)),
      chainCar: views('chainCar', (view, car: ChainCar) => this.drawChainCar(view, car)),
      bomber: views('bomber', (view, bomber: Bomber) => this.drawBomber(view, bomber)),
      drumTruck: views('drumTruck', (view, truck: DrumTruck) => this.drawDrumTruck(view, truck)),
    };
  }

  flash(kind: VehicleKind, id: number): void {
    const view = this.views[kind].get(id);
    if (view !== undefined) view.flashMs = FLASH_MS;
  }

  update(frame: Frame, run: Run): void {
    this.frame = frame;
    this.chain.start();
    this.views.rammer.sync(run.rammers.list);
    this.views.shieldTruck.sync(run.shieldTrucks.list);
    this.views.chainCar.sync(run.chainPairs.list);
    this.views.bomber.sync(run.bombers.list);
    this.views.drumTruck.sync(run.drumTrucks.list);
    this.chain.finish();
  }

  private create(kind: VehicleKind): VehicleView {
    const { scene } = this;
    const rig = ENEMY_RIGS[kind];
    return new VehicleView(
      addArt(scene, 'vehicleShadow', DEPTH.shadows),
      addArt(scene, 'beams', DEPTH.beams).setFlipY(true).setOrigin(0.5, 0).setTint(0xffd9a0),
      addArt(scene, rig.body, DEPTH.vehicle),
      rig.parts.map((part) => addArt(scene, part.frame, DEPTH.vehicle + 0.1)),
      addFill(scene, COLORS.ink, DEPTH.labels),
      addFill(scene, COLORS.bad, DEPTH.labels),
    );
  }

  /** Puts the body, its shadow, lights, mounted parts and bar where they belong. */
  private place(kind: VehicleKind, view: VehicleView, target: Target, pose: Pose = {}): { x: number; y: number; scale: number } {
    const { alpha, dtMs } = this.frame;
    const { yaw = 0, shiver = 0, bar = target.health / target.maxHealth, armored = false } = pose;
    const rig = ENEMY_RIGS[kind];
    const z = lerp(target.prevZ, target.z, alpha);
    const scale = this.projection.scale(z);
    const x = this.projection.x(lerp(target.prevX, target.x, alpha), z) + shiver;
    const y = this.projection.y(z) - view.knock * KNOCK_PX;
    const [cos, sin] = [Math.cos(yaw) * scale, Math.sin(yaw) * scale];
    castShadow(view.shadow, x, y, this.light, scale * rig.shadow.x, scale * rig.shadow.y).setRotation(yaw);
    view.beams
      .setVisible(this.light.headlights)
      .setPosition(x - sin * rig.nose, y + cos * rig.nose)
      .setScale(BEAM_SCALE * scale)
      .setRotation(yaw);
    view.body.setPosition(x, y).setScale(ART_SCALE * scale).setRotation(yaw);
    view.mounted.forEach((sprite, i) => {
      const part = rig.parts[i]!;
      sprite
        .setPosition(x + part.x * cos - part.y * sin, y + part.x * sin + part.y * cos)
        .setScale(ART_SCALE * scale)
        .setRotation(yaw);
    });
    view.tint(dtMs, target.status, view.body, ...view.mounted);
    view.barBack.setPosition(x, y - 84 * scale).setDisplaySize(BAR_WIDTH + 6, 14);
    view.bar
      .setPosition(x - (BAR_WIDTH * (1 - bar)) / 2, y - 84 * scale)
      .setDisplaySize(Math.max(1, BAR_WIDTH * bar), 8)
      .setTint(armored ? COLORS.armor : COLORS.bad);
    return { x, y, scale };
  }

  private drawShieldTruck(view: VehicleView, truck: ShieldTruck): void {
    const armored = truck.plate > 0;
    // Its nose points down the screen, so turning to its left side means turning clockwise.
    this.place('shieldTruck', view, truck, {
      yaw: -truck.turn * YAW,
      shiver: truck.phase === 'warning' ? Math.sin(this.frame.timeMs * 0.09) * 3 : 0,
      ...(armored ? { bar: truck.plate / truck.maxPlate, armored } : {}),
    });
    view.mounted[0]!.setVisible(armored).setFrame(truck.plate < truck.maxPlate * 0.5 ? 'shieldPlateHurt' : 'shieldPlate', false, false);
  }

  private drawChainCar(view: VehicleView, car: ChainCar): void {
    const { alpha, timeMs } = this.frame;
    const { x, y, scale } = this.place('chainCar', view, car);
    view.body.setFlipX(car.side === 'right');
    const { partner } = car;
    if (partner === null || car.side === 'right') return;
    const right = this.projection.x(lerp(partner.prevX, partner.x, alpha), car.z);
    const from = x + CHAIN.fromX * scale;
    const room = right - CHAIN.fromX * scale - from;
    const links = Math.max(1, Math.round(room / (CHAIN.linkEvery * scale)));
    for (let i = 0; i < links; i++) {
      const t = (i + 0.5) / links;
      const slack = Math.sin(t * Math.PI) * (16 + Math.sin(timeMs * 0.012 + t * 9) * 5);
      this.chain.next().setPosition(from + room * t, y + slack * scale).setScale(ART_SCALE * scale);
    }
  }

  private drawBomber(view: VehicleView, bomber: Bomber): void {
    const { x, y, scale } = this.place('bomber', view, bomber);
    const [arm] = view.mounted;
    const rest = ENEMY_RIGS.bomber.parts[0];
    // The arm lies back, tips over as it throws, and creaks back again.
    const thrown = BOMBER.everyMs - bomber.waitMs;
    const over = bomber.throwsLeft < BOMBER.throws && thrown < ARM_BACK_MS ? 1 - thrown / ARM_BACK_MS : 0;
    const drawn = bomber.waitMs < BOMBER.windUpMs ? 1 - Math.max(0, bomber.waitMs) / BOMBER.windUpMs : 0;
    const height = arm!.height * ART_SCALE;
    arm!
      .setOrigin(0.5, 0.5 + BOMBER_ARM.pivotY / height)
      .setPosition(x, y + (rest.y + BOMBER_ARM.pivotY) * scale)
      .setScale(ART_SCALE * scale * (1 + drawn * 0.12), ART_SCALE * scale * (1 + drawn * 0.18 - over * 1.8));
  }

  private drawDrumTruck(view: VehicleView, truck: DrumTruck): void {
    const beat = truck.beatMs / DRUM_TRUCK.beatMs;
    const { scale } = this.place('drumTruck', view, truck, { shiver: beat < 0.12 ? 2 : 0 });
    const [left, right, drummer] = view.mounted;
    const thump = ART_SCALE * scale * (1 + 0.24 * Math.max(0, 1 - beat * 2.4));
    left!.setScale(thump);
    right!.setScale(thump);
    drummer!.setFrame(beat < 0.4 ? 'drummerDown' : 'drummerUp');
  }
}
