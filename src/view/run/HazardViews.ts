import type Phaser from 'phaser';
import { HAZARDS } from '../../sim/content/enemies';
import type { Hazard, Hazards } from '../../sim/run/enemies/Hazards';
import { ART_SCALE } from '../art/sheets';
import type { Effects } from './Effects';
import type { Light } from '../art/looks';
import { DEPTH } from '../art/palette';
import { FLASH_MS, Parts, pooledViews, type Frame } from './parts';
import { lerp, type Projection } from './Projection';
import { Stamps, addArt, castShadow, type KeyedViews, type Sprite } from '../art/sprites';

/** One piece of wall, as drawn. */
const WALL_PIECE = 96;
const SCRAPE_EVERY_MS = 60;

class LyingView extends Parts {
  constructor(
    readonly shadow: Sprite,
    readonly body: Sprite,
  ) {
    super([shadow, body]);
  }
}

/** Wrecks, mines and low walls. */
export class HazardViews {
  private readonly lying: KeyedViews<Hazard, LyingView>;
  private readonly walls: Stamps;
  private readonly litWalls: Stamps;
  private frame: Frame = { dtMs: 0, timeMs: 0, alpha: 0 };

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
    private readonly effects: Effects,
    private readonly light: Light,
  ) {
    this.lying = pooledViews(
      () => new LyingView(addArt(scene, 'vehicleShadow', DEPTH.shadows), addArt(scene, 'roadWreck', DEPTH.barricade)),
      (view, hazard) => this.drawLying(view, hazard),
    );
    this.walls = new Stamps(scene, 'barrier', DEPTH.barricade);
    this.litWalls = new Stamps(scene, 'barrierLit', DEPTH.barricade);
  }

  flash(id: number): void {
    const view = this.lying.get(id);
    if (view !== undefined) view.flashMs = FLASH_MS;
  }

  update(frame: Frame, { list }: Hazards): void {
    this.frame = frame;
    this.lying.sync(list.filter((hazard) => hazard.what !== 'barrier'));
    const lit = Math.floor(frame.timeMs / 260) % 2 === 0;
    this.walls.start();
    this.litWalls.start();
    for (const hazard of list) if (hazard.what === 'barrier') this.drawWall(lit ? this.litWalls : this.walls, hazard);
    this.walls.finish();
    this.litWalls.finish();
  }

  private drawLying(view: LyingView, hazard: Hazard): void {
    const { dtMs, timeMs, alpha } = this.frame;
    const z = lerp(hazard.prevZ, hazard.z, alpha);
    const scale = this.projection.scale(z);
    const [x, y] = [this.projection.x(hazard.x, z), this.projection.y(z)];
    const mine = hazard.what === 'mine';
    const size = scale * (mine ? 1.15 : hazard.halfWidth / HAZARDS.wreck.halfWidth);
    // The nearer you are, the faster it blinks.
    const lit = mine && Math.floor(timeMs / (hazard.z < 330 ? 80 : 240)) % 2 === 0;
    view.body
      .setFrame(mine ? (lit ? 'mineLit' : 'mine') : 'roadWreck')
      .setPosition(x, y)
      .setScale(ART_SCALE * size * (view.flashMs > 0 ? 1.04 : 1))
      .setFlipX(!mine && hazard.id % 2 === 0)
      .setRotation(hazard.speed > 0 ? Math.sin(timeMs * 0.02 + hazard.id) * 0.14 : 0);
    castShadow(view.shadow, x, y, this.light, size * (mine ? 0.4 : 0.86), size * (mine ? 0.36 : 0.8)).setRotation(view.body.rotation - (mine ? 0 : 0.4));
    view.tint(dtMs, hazard.status, view.body);
    if (hazard.speed > 0 && Math.random() * SCRAPE_EVERY_MS < dtMs) {
      this.effects.burst(x + (Math.random() - 0.5) * 90 * size, y - 40, 2, 0xffd38a, 260, 0.45);
      this.effects.dust(x, y - 50, 1.6, 120, 0.4);
    }
  }

  private drawWall(stamps: Stamps, hazard: Hazard): void {
    const z = lerp(hazard.prevZ, hazard.z, this.frame.alpha);
    const scale = this.projection.scale(z);
    const pieces = Math.max(1, Math.round((hazard.halfWidth * 2) / WALL_PIECE));
    const width = (hazard.halfWidth * 2) / pieces;
    for (let i = 0; i < pieces; i++) {
      const x = hazard.x - hazard.halfWidth + width * (i + 0.5);
      stamps
        .next()
        .setPosition(this.projection.x(x, z), this.projection.y(z))
        .setScale((ART_SCALE * scale * width) / WALL_PIECE, ART_SCALE * scale * 1.1);
    }
  }
}
