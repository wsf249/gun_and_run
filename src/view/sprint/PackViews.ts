import type Phaser from 'phaser';
import { PACK_CORE_SLOTS, ROAD_HALF_WIDTH } from '../../sim/geometry';
import type { Pack } from '../../sim/run/Packs';
import { Crowd, type CrowdStyle } from './Crowd';
import type { Effects } from './Effects';
import { COLORS, DEPTH } from './palette';
import { lerp, type Projection } from './Projection';
import { KeyedViews, addArt, addDigits, hiddenPool, setDigits, type Digits } from './sprites';

const STYLE: CrowdStyle = {
  frames: ['raider0', 'raider1', 'raider2', 'raider3'],
  depth: DEPTH.raiders,
  coreSlots: PACK_CORE_SLOTS,
  roadLimit: ROAD_HALF_WIDTH - 10,
};
const PULSE_MS = 110;

/** Smaller packs get a smaller number, so it never hides them. */
const labelSize = (count: number): number => 0.62 + 0.38 * Math.min(1, count / 25);

interface PackView {
  readonly crowd: Crowd;
  readonly label: Digits;
  z: number;
  pulseMs: number;
  /** Where the last shot landed, so raiders fall at that side. */
  hitX: number;
  hitZ: number;
}

export class PackViews {
  private readonly views: KeyedViews<Pack, PackView>;
  private readonly idle: PackView[] = [];
  private frame = { dtMs: 0, timeMs: 0, alpha: 0 };

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
    private readonly effects: Effects,
  ) {
    const raiders = hiddenPool(() => addArt(scene, 'raider0', DEPTH.raiders));
    const create = (): PackView => ({
      crowd: new Crowd(raiders, projection, STYLE),
      label: addDigits(scene, 58, DEPTH.labels).setTint(COLORS.enemyLight),
      z: 0,
      pulseMs: 0,
      hitX: 0,
      hitZ: 0,
    });
    this.views = new KeyedViews(
      (pack) => {
        const view = this.idle.pop() ?? create();
        view.crowd.grow(pack.count, pack.x, null);
        view.label.setVisible(true);
        view.pulseMs = 0;
        view.hitX = pack.x;
        view.hitZ = -200;
        return view;
      },
      (view, pack) => this.draw(view, pack),
      (view) => {
        view.crowd.shrink(0, view.hitX, view.hitZ, (x, z) => this.fall(x, view.z + z));
        view.label.setVisible(false);
        this.idle.push(view);
      },
    );
  }

  hit(id: number, x: number): void {
    const view = this.views.get(id);
    if (view !== undefined) view.hitX = x;
  }

  update(dtMs: number, timeMs: number, alpha: number, packs: readonly Pack[]): void {
    this.frame = { dtMs, timeMs, alpha };
    this.views.sync(packs);
  }

  private draw(view: PackView, pack: Pack): void {
    const { dtMs, timeMs, alpha } = this.frame;
    const x = lerp(pack.prevX, pack.x, alpha);
    const z = lerp(pack.prevZ, pack.z, alpha);
    view.z = z;
    if (pack.count < view.crowd.count) {
      view.crowd.shrink(pack.count, view.hitX, view.hitZ, (fx, fz) => this.fall(fx, z + fz));
      view.pulseMs = PULSE_MS;
    }
    view.crowd.update(dtMs, timeMs, x, z, pack.stunnedMs <= 0);
    view.pulseMs = Math.max(0, view.pulseMs - dtMs);
    setDigits(view.label, String(pack.count));
    view.label
      .setPosition(this.projection.x(x, z), this.projection.y(z))
      .setScale(this.projection.scale(z) * labelSize(pack.count) * (1 + 0.25 * (view.pulseMs / PULSE_MS)));
  }

  private fall(x: number, z: number): void {
    const [px, py] = [this.projection.x(x, z), this.projection.y(z)];
    this.effects.tumble(
      'raider0',
      px,
      py,
      (Math.random() - 0.5) * 420,
      -120 - Math.random() * 220,
      this.projection.scale(z),
    );
  }
}
