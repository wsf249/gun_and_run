import type Phaser from 'phaser';
import { ROAD_HALF_WIDTH, packSlot } from '../../sim/geometry';
import { LEAPER, type PackKind } from '../../sim/content/enemies';
import type { Parted, RunEvent } from '../../sim/run/events';
import { rushing, type Pack, type Packs } from '../../sim/run/Packs';
import { slowFactor } from '../../sim/run/Targets';
import type { RunFrame } from '../art/sheets';
import { Crowd, type RunCycle, type Runner } from './Crowd';
import type { Effects } from './Effects';
import type { Light } from '../art/looks';
import { COLORS, DEPTH } from '../art/palette';
import type { Frame } from './parts';
import { lerp, type Projection } from './Projection';
import { KeyedViews, addArt, addDigits, hiddenPool, setDigits, type Digits } from '../art/sprites';

const RAIDER: RunCycle = ['raider0', 'raider1', 'raider2', 'raider3'];
const BRUTE: RunCycle = ['brute0', 'brute1', 'brute2', 'brute3'];
const HOOD: RunCycle = ['hood0', 'hood1', 'hood2', 'hood3'];
const LEAPERS: RunCycle = ['leaper0', 'leaper1', 'leaper2', 'leaper3'];
/** Leapers and weavers wear their own colours, so you know what is coming. */
const CYCLES: Record<PackKind, readonly RunCycle[]> = {
  raider: [RAIDER, RAIDER, BRUTE],
  leaper: [LEAPERS],
  weaver: [HOOD],
};
/** How high they jump, and how much faster they step while the drums beat. */
const LEAP_PX = 62;
const RALLIED_STRIDE = 1.7;
const RUSHING_STRIDE = 1.45;
const PULSE_MS = 110;
/** How fast the number follows when raiders part and the middle of a pack is suddenly elsewhere. */
const LABEL_PER_MS = 0.012;

/** Smaller packs get a smaller number, so it never hides them. */
const labelSize = (count: number): number => 0.62 + 0.38 * Math.min(1, count / 25);

interface PackView {
  readonly variant: PackKind;
  readonly crowd: Crowd;
  readonly label: Digits;
  readonly shape: { spread: number };
  labelX: number;
  z: number;
  pulseMs: number;
  strideMs: number;
  /** Where the last shot landed, so raiders fall at that side. */
  hitX: number;
  hitZ: number;
}

export class PackViews {
  private readonly views: KeyedViews<Pack, PackView>;
  private readonly idle: PackView[] = [];
  /** Runners of packs that have parted, until the new packs come on. */
  private readonly onTheirWay = new Map<number, Runner[]>();
  private readonly strays: Crowd;
  private frame = { dtMs: 0, alpha: 0 };
  private stride = 1;

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
    private readonly effects: Effects,
    light: Light,
  ) {
    const raiders = hiddenPool(() => addArt(scene, 'raider0', DEPTH.raiders));
    const shadows = hiddenPool(() => addArt(scene, 'runnerShadow', DEPTH.shadows));
    const create = (variant: PackKind): PackView => {
      const shape = { spread: 1 };
      return {
        variant,
        shape,
        crowd: new Crowd(raiders, shadows, projection, {
          cycles: CYCLES[variant],
          airborne: 'leaperJump',
          light,
          depth: DEPTH.raiders,
          placeOf: (slot) => packSlot(slot, shape.spread),
          roadLimit: ROAD_HALF_WIDTH - 10,
        }),
        label: addDigits(scene, 58, DEPTH.labels).setTint(COLORS.enemyLight),
        labelX: 0,
        z: 0,
        pulseMs: 0,
        strideMs: 0,
        hitX: 0,
        hitZ: 0,
      };
    };
    this.strays = create('raider').crowd;
    this.views = new KeyedViews(
      (pack) => {
        const spare = this.idle.findIndex((idle) => idle.variant === pack.variant);
        const view = spare >= 0 ? this.idle.splice(spare, 1)[0]! : create(pack.variant);
        view.shape.spread = pack.spread;
        view.labelX = pack.x;
        const parted = this.onTheirWay.get(pack.id);
        if (parted !== undefined) {
          this.onTheirWay.delete(pack.id);
          view.crowd.adopt(parted);
          view.crowd.regroup(pack.x);
        }
        view.crowd.grow(pack.count, pack.x, null);
        view.label.setVisible(true);
        view.pulseMs = 0;
        view.hitX = pack.x;
        view.hitZ = -200;
        return view;
      },
      (view, pack) => this.draw(view, pack),
      (view) => {
        view.crowd.shrink(0, view.hitX, view.hitZ, (x, z, frame) => this.fall(x, view.z + z, frame));
        view.label.setVisible(false);
        this.idle.push(view);
      },
    );
  }

  hit(id: number, x: number): void {
    const view = this.views.get(id);
    if (view !== undefined) view.hitX = x;
  }

  /** Those who miss the squad run on: the same runners, in a pack of their own. */
  part({ id, left, right }: Extract<RunEvent, { type: 'packParted' }>): void {
    const view = this.views.get(id);
    if (view === undefined) return;
    const leave = (parted: Parted | null, side: -1 | 1): void => {
      if (parted !== null) this.onTheirWay.set(parted.id, view.crowd.release(parted.count, side));
    };
    leave(left, -1);
    leave(right, 1);
  }

  update({ dtMs, alpha }: Frame, { list, rallied }: Packs): void {
    this.frame = { dtMs, alpha };
    this.stride = rallied ? RALLIED_STRIDE : 1;
    this.views.sync(list);
    // Shot down before anyone saw them leave.
    for (const [id, runners] of this.onTheirWay) {
      this.strays.adopt(runners);
      this.strays.clear();
      this.onTheirWay.delete(id);
    }
  }

  private draw(view: PackView, pack: Pack): void {
    const { dtMs, alpha } = this.frame;
    const x = lerp(pack.prevX, pack.x, alpha);
    const z = lerp(pack.prevZ, pack.z, alpha);
    view.z = z;
    if (pack.spread !== view.shape.spread) {
      view.shape.spread = pack.spread;
      view.crowd.regroup(x);
    }
    if (pack.count < view.crowd.count) {
      view.crowd.shrink(pack.count, view.hitX, view.hitZ, (fx, fz, frame) => this.fall(fx, z + fz, frame));
      view.pulseMs = PULSE_MS;
    }
    const { stunnedMs, slowMs } = pack.status;
    view.crowd.setChilled(stunnedMs > 0 || slowMs > 0);
    // Slowed runners also step slower.
    view.strideMs += dtMs * slowFactor(pack.status) * this.stride * (rushing(pack) ? RUSHING_STRIDE : 1);
    const lift = pack.airMs > 0 ? Math.sin((pack.airMs / LEAPER.airMs) * Math.PI) * LEAP_PX : 0;
    view.crowd.update(dtMs, view.strideMs, x, z, stunnedMs <= 0, lift);
    view.pulseMs = Math.max(0, view.pulseMs - dtMs);
    setDigits(view.label, String(pack.count));
    view.labelX += (x - view.labelX) * Math.min(1, dtMs * LABEL_PER_MS);
    view.label
      // Once they are past nobody needs it, and it would run into the squad's own number.
      .setAlpha(Math.max(0, Math.min(1, 1 + (z + 30) / 70)))
      .setPosition(this.projection.x(view.labelX, z), this.projection.y(z) - lift)
      .setScale(this.projection.scale(z) * labelSize(pack.count) * (1 + 0.25 * (view.pulseMs / PULSE_MS)));
  }

  private fall(x: number, z: number, frame: RunFrame): void {
    const [px, py] = [this.projection.x(x, z), this.projection.y(z)];
    this.effects.tumble(
      frame,
      px,
      py,
      (Math.random() - 0.5) * 420,
      -120 - Math.random() * 220,
      this.projection.scale(z),
    );
  }
}
