import type Phaser from 'phaser';
import { ROAD_HALF_WIDTH, SIGHT } from '../../sim/geometry';
import type { Barricade, Barricades } from '../../sim/run/Barricades';
import type { Crate } from '../../sim/run/Crates';
import { ART_SCALE, type RunFrame } from '../art/sheets';
import type { Light } from '../art/looks';
import { COLORS, DEPTH } from '../art/palette';
import { FLASH_MS, KNOCK_PX, Parts, pooledViews, type Frame } from './parts';
import { lerp, type Projection } from './Projection';
import { addArt, addDigits, castShadow, setDigits, type Digits, type KeyedViews, type Sprite } from '../art/sprites';

class CrateView extends Parts {
  constructor(
    readonly shadow: Sprite,
    readonly body: Sprite,
    readonly label: Digits,
  ) {
    super([shadow, body, label]);
  }
}

class BarricadeView extends Parts {
  constructor(
    readonly pieces: readonly Sprite[],
    readonly weak: Sprite,
    readonly label: Digits,
  ) {
    super([...pieces, weak, label]);
  }
}

const CRATE_FRAMES: readonly RunFrame[] = ['crate0', 'crate1', 'crate2', 'crate3'];
const PIECES = 8;
/** How near the middle of the weak spot a whole piece may still stand. */
const WEAK_CLEARANCE = 62;

/** Crates and the finale's barricades. */
export class ObstacleViews {
  private readonly crates: KeyedViews<Crate, CrateView>;
  private readonly lines: KeyedViews<Barricade, BarricadeView>;
  private frame: Frame = { dtMs: 0, timeMs: 0, alpha: 0 };
  private carX = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
    private readonly barricades: Barricades,
    private readonly light: Light,
  ) {
    this.crates = pooledViews(
      () =>
        new CrateView(
          addArt(scene, 'crateShadow', DEPTH.shadows),
          addArt(scene, 'crate0', DEPTH.crate),
          addDigits(scene, 38, DEPTH.labels),
        ),
      (view, crate) => this.drawCrate(view, crate),
    );
    this.lines = pooledViews(
      () =>
        new BarricadeView(
          Array.from({ length: PIECES }, (_, i) =>
            addArt(scene, i % 3 === 1 ? 'barricadeTyres' : 'barricadeSpikes', DEPTH.barricade),
          ),
          addArt(scene, 'barricadeWeak', DEPTH.barricade + 0.1),
          addDigits(scene, 60, DEPTH.labels),
        ),
      (view, line) => this.drawLine(view, line),
    );
  }

  flash(target: 'crate' | 'barricade', id: number): void {
    const view = (target === 'crate' ? this.crates : this.lines).get(id);
    if (view !== undefined) view.flashMs = FLASH_MS;
  }

  update(frame: Frame, crates: readonly Crate[], carX: number): void {
    this.frame = frame;
    this.carX = carX;
    this.crates.sync(crates);
    this.lines.sync(this.barricades.list.filter((line) => line.z < SIGHT + 120));
  }

  private drawCrate(view: CrateView, crate: Crate): void {
    const { dtMs, alpha } = this.frame;
    const z = lerp(crate.prevZ, crate.z, alpha);
    const scale = this.projection.scale(z);
    const [x, y] = [this.projection.x(crate.x, z), this.projection.y(z) - view.knock * KNOCK_PX];
    const hit = view.flashMs > 0;
    castShadow(view.shadow, x, y, this.light, scale);
    view.body
      .setFrame(CRATE_FRAMES[crate.stage]!)
      .setPosition(x, y)
      .setScale(ART_SCALE * scale * (hit ? 1.05 : 1));
    view.tint(dtMs, crate.status, view.body);
    setDigits(view.label, String(Math.ceil(crate.health)));
    view.label.setPosition(x, y).setScale(scale);
  }

  private drawLine(view: BarricadeView, line: Barricade): void {
    const { dtMs, alpha } = this.frame;
    const z = lerp(line.prevZ, line.z, alpha);
    const scale = this.projection.scale(z);
    const y = this.projection.y(z);
    const step = (ROAD_HALF_WIDTH * 2) / PIECES;
    view.pieces.forEach((piece, i) => {
      piece
        .setPosition(this.projection.x(-ROAD_HALF_WIDTH + step * (i + 0.5), z), y + (i % 2) * 5)
        .setScale(ART_SCALE * scale)
        .setVisible(Math.abs(-ROAD_HALF_WIDTH + step * (i + 0.5) - line.weakX) > WEAK_CLEARANCE);
      view.tint(i === PIECES - 1 ? dtMs : 0, line.status, piece);
    });
    // The number is what it costs from where the car is now, and it waits at the weak spot.
    const aimed = this.barricades.isWeakAt(line, this.carX);
    const weakX = this.projection.x(line.weakX, z);
    view.weak.setPosition(weakX, y).setScale(ART_SCALE * scale * (aimed ? 1.08 : 1));
    setDigits(view.label, String(this.barricades.costOf(line, this.carX)));
    view.label.setPosition(weakX, y).setScale(scale * (aimed ? 1.12 : 1)).setTint(aimed ? COLORS.goodLight : COLORS.enemyLight);
  }
}
