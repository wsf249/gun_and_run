import type Phaser from 'phaser';
import { RAMMER } from '../../sim/content/combat';
import { ROAD_HALF_WIDTH, SIGHT } from '../../sim/geometry';
import type { Barricade, Barricades } from '../../sim/run/Barricades';
import type { Crate } from '../../sim/run/Crates';
import type { Rammer } from '../../sim/run/Rammers';
import type { Status } from '../../sim/run/Targets';
import { ART_SCALE, type RunFrame } from './art';
import type { Light } from './looks';
import { COLORS, DEPTH } from './palette';
import { lerp, type Projection } from './Projection';
import { ENEMY_RIGS } from './rigs';
import {
  KeyedViews,
  addArt,
  addDigits,
  addFill,
  castShadow,
  hiddenPool,
  setDigits,
  tintBy,
  type Digits,
  type Sprite,
} from './sprites';

const FLASH_MS = 60;

/** A group of parts that show and hide together. */
class Parts {
  flashMs = 0;
  constructor(private readonly parts: readonly { setVisible(on: boolean): unknown; destroy(): void }[]) {}
  setVisible(on: boolean): void {
    for (const part of this.parts) part.setVisible(on);
    this.flashMs = 0;
  }
  destroy(): void {
    for (const part of this.parts) part.destroy();
  }
  /** Flashes `body` when hit and chills it while stunned or slowed. */
  tint(dtMs: number, body: Sprite, { stunnedMs, slowMs }: Status): void {
    this.flashMs = Math.max(0, this.flashMs - dtMs);
    const hit = this.flashMs > 0;
    tintBy(body, !hit && (stunnedMs > 0 || slowMs > 0), hit ? 0xffd9d0 : COLORS.white);
  }
}

function pooledViews<S extends { readonly id: number }, V extends Parts>(
  create: () => V,
  draw: (view: V, item: S) => void,
): KeyedViews<S, V> {
  const pool = hiddenPool(create);
  return new KeyedViews<S, V>(
    () => {
      const view = pool.acquire();
      view.setVisible(true);
      return view;
    },
    draw,
    (view) => pool.release(view),
  );
}

class CrateView extends Parts {
  constructor(
    readonly shadow: Sprite,
    readonly body: Sprite,
    readonly label: Digits,
  ) {
    super([shadow, body, label]);
  }
}

class RammerView extends Parts {
  constructor(
    readonly lane: Sprite,
    readonly chevrons: readonly Sprite[],
    readonly shadow: Sprite,
    readonly beams: Sprite,
    readonly body: Sprite,
    readonly barBack: Sprite,
    readonly bar: Sprite,
  ) {
    super([lane, ...chevrons, shadow, beams, body, barBack, bar]);
  }
}

class BarricadeView extends Parts {
  constructor(
    readonly pieces: readonly Sprite[],
    readonly label: Digits,
  ) {
    super([...pieces, label]);
  }
}

const CRATE_FRAMES: readonly RunFrame[] = ['crate0', 'crate1', 'crate2', 'crate3'];
const CHEVRONS = 6;
const PIECES = 8;
const BAR_WIDTH = 92;
/** The beams are drawn at half size, and an enemy's are shorter than yours. */
const BEAM_SCALE = ART_SCALE * 1.5;

/** Crates, the rammer with its warning lane, and the finale's barricades. */
export class ObstacleViews {
  private readonly crates: KeyedViews<Crate, CrateView>;
  private readonly rammers: KeyedViews<Rammer, RammerView>;
  private readonly lines: KeyedViews<Barricade, BarricadeView>;
  private frame = { dtMs: 0, timeMs: 0, alpha: 0 };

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
    this.rammers = pooledViews(
      () =>
        new RammerView(
          addFill(scene, COLORS.warning, DEPTH.warning),
          Array.from({ length: CHEVRONS }, () =>
            addArt(scene, 'chevron', DEPTH.warning).setTint(COLORS.warning),
          ),
          addArt(scene, 'vehicleShadow', DEPTH.shadows),
          addArt(scene, 'beams', DEPTH.beams).setFlipY(true).setOrigin(0.5, 0).setTint(0xffd9a0),
          addArt(scene, ENEMY_RIGS.rammer.body, DEPTH.vehicle),
          addFill(scene, COLORS.ink, DEPTH.labels),
          addFill(scene, COLORS.bad, DEPTH.labels),
        ),
      (view, rammer) => this.drawRammer(view, rammer),
    );
    this.lines = pooledViews(
      () =>
        new BarricadeView(
          Array.from({ length: PIECES }, (_, i) =>
            addArt(scene, i % 3 === 1 ? 'barricadeTyres' : 'barricadeSpikes', DEPTH.barricade),
          ),
          addDigits(scene, 60, DEPTH.labels).setTint(COLORS.enemyLight),
        ),
      (view, line) => this.drawLine(view, line),
    );
  }

  flash(target: 'crate' | 'rammer' | 'barricade', id: number): void {
    const views = { crate: this.crates, rammer: this.rammers, barricade: this.lines }[target];
    const view = views.get(id);
    if (view !== undefined) view.flashMs = FLASH_MS;
  }

  update(
    dtMs: number,
    timeMs: number,
    alpha: number,
    crates: readonly Crate[],
    rammers: readonly Rammer[],
  ): void {
    this.frame = { dtMs, timeMs, alpha };
    this.crates.sync(crates);
    this.rammers.sync(rammers);
    this.lines.sync(this.barricades.list.filter((line) => line.z < SIGHT + 120));
  }

  private drawCrate(view: CrateView, crate: Crate): void {
    const { dtMs, alpha } = this.frame;
    const z = lerp(crate.prevZ, crate.z, alpha);
    const scale = this.projection.scale(z);
    const [x, y] = [this.projection.x(crate.x, z), this.projection.y(z)];
    const hit = view.flashMs > 0;
    castShadow(view.shadow, x, y, this.light, scale);
    view.body
      .setFrame(CRATE_FRAMES[crate.stage]!)
      .setPosition(x, y)
      .setScale(ART_SCALE * scale * (hit ? 1.05 : 1));
    view.tint(dtMs, view.body, crate.status);
    setDigits(view.label, String(Math.ceil(crate.health)));
    view.label.setPosition(x, y).setScale(scale);
  }

  private drawRammer(view: RammerView, rammer: Rammer): void {
    const { dtMs, timeMs, alpha } = this.frame;
    const z = lerp(rammer.prevZ, rammer.z, alpha);
    const scale = this.projection.scale(z);
    const warning = !rammer.hasHit && z > 0 && rammer.status.disarmedMs <= 0;
    const pulse = 0.5 + 0.5 * Math.sin(timeMs * 0.018);

    const near = this.projection.nearestZ;
    const mid = (z + near) / 2;
    view.lane
      .setVisible(warning)
      .setPosition(this.projection.x(rammer.x, mid), this.projection.y(mid))
      .setDisplaySize(RAMMER.halfWidth * 2 * this.projection.scale(mid), (z - near) * this.projection.lengthScale)
      .setAlpha(0.16 + 0.14 * pulse);
    view.chevrons.forEach((chevron, i) => {
      const at = z - 90 - (((timeMs * 0.45) % 130) + i * 130);
      chevron
        .setVisible(warning && at > near)
        .setPosition(this.projection.x(rammer.x, at), this.projection.y(at))
        .setScale(ART_SCALE * this.projection.scale(at))
        .setAlpha(0.75);
    });

    const shiver = rammer.warnMs > 0 ? Math.sin(timeMs * 0.09) * 3 : 0;
    const [x, y] = [this.projection.x(rammer.x, z) + shiver, this.projection.y(z)];
    const rig = ENEMY_RIGS.rammer;
    castShadow(view.shadow, x, y, this.light, scale * rig.shadow.x, scale * rig.shadow.y);
    view.beams.setVisible(this.light.headlights).setPosition(x, y + rig.nose * scale).setScale(BEAM_SCALE * scale);
    view.body.setPosition(x, y).setScale(ART_SCALE * scale);
    view.tint(dtMs, view.body, rammer.status);
    const left = rammer.health / rammer.maxHealth;
    view.barBack.setPosition(x, y - 84 * scale).setDisplaySize(BAR_WIDTH + 6, 14);
    view.bar
      .setPosition(x - (BAR_WIDTH * (1 - left)) / 2, y - 84 * scale)
      .setDisplaySize(Math.max(1, BAR_WIDTH * left), 8);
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
        .setScale(ART_SCALE * scale);
      view.tint(i === 0 ? dtMs : 0, piece, line.status);
    });
    setDigits(view.label, String(this.barricades.costOf(line)));
    view.label.setPosition(this.projection.x(0, z), y).setScale(scale);
  }
}
