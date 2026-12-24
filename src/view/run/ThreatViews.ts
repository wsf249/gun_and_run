import type Phaser from 'phaser';
import { BOMB } from '../../sim/content/enemies';
import type { Run } from '../../sim/run/Run';
import type { Warning } from '../../sim/run/Warnings';
import { ART_SCALE } from '../art/sheets';
import { COLORS, DEPTH } from '../art/palette';
import type { Frame } from './parts';
import { lerp, type Projection } from './Projection';
import { Stamps } from '../art/sprites';

const EDGE = 6;
const CHEVRON_EVERY = 128;
/** Half the landing marker, as drawn. */
const MARKER_RADIUS = 58;
/** How high a bomb flies, in px at the car. */
const BOMB_HEIGHT = 150;

/** Everything yellow: lanes about to be hit, bomb marks, and the bombs and bullets themselves. */
export class ThreatViews {
  private readonly strips: Stamps;
  private readonly edges: Stamps;
  private readonly chevrons: Stamps;
  private readonly markers: Stamps;
  private readonly rings: Stamps;
  private readonly bombShadows: Stamps;
  private readonly bombs: Stamps;
  private readonly shots: Stamps;

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
  ) {
    this.strips = new Stamps(scene, 'fill', DEPTH.warning);
    this.edges = new Stamps(scene, 'fill', DEPTH.warning + 0.1);
    this.chevrons = new Stamps(scene, 'chevron', DEPTH.warning + 0.2);
    this.markers = new Stamps(scene, 'landingMarker', DEPTH.warning + 0.3);
    this.rings = new Stamps(scene, 'ring', DEPTH.warning + 0.4);
    this.bombShadows = new Stamps(scene, 'runnerShadow', DEPTH.shadows);
    this.bombs = new Stamps(scene, 'bomb', DEPTH.drone);
    this.shots = new Stamps(scene, 'shotEnemy', DEPTH.gear + 0.5);
  }

  update(frame: Frame, run: Run): void {
    const all = [this.strips, this.edges, this.chevrons, this.markers, this.rings, this.bombShadows, this.bombs, this.shots];
    for (const stamps of all) stamps.start();
    for (const warning of run.warnings.list) this.drawStrip(frame, warning);
    this.drawBombs(frame, run);
    this.drawShots(frame, run);
    for (const stamps of all) stamps.finish();
  }

  private drawStrip({ timeMs }: Frame, { fromX, fromZ, x, halfWidth, progress }: Warning): void {
    const { projection } = this;
    const near = projection.nearestZ;
    // Follow the line past the car, down to the edge of the screen.
    const slope = fromZ > 0 ? (fromX - x) / fromZ : 0;
    const [topX, topY] = [projection.x(fromX, fromZ), projection.y(fromZ)];
    const [endX, endY] = [projection.x(x + slope * near, near), projection.y(near)];
    const length = Math.hypot(endX - topX, endY - topY);
    if (length < 1) return;
    const angle = Math.atan2(endY - topY, endX - topX);
    const [dirX, dirY] = [Math.cos(angle), Math.sin(angle)];
    const width = halfWidth * 2 * projection.scale((fromZ + near) / 2);
    const pulse = 0.5 + 0.5 * Math.sin(timeMs * (0.014 + progress * 0.016));
    const strip = (share: number, alpha: number): void => {
      this.strips
        .next()
        .setPosition(topX + (dirX * length * share) / 2, topY + (dirY * length * share) / 2)
        .setRotation(angle)
        .setDisplaySize(length * share, width)
        .setTint(COLORS.warning)
        .setAlpha(alpha);
    };
    strip(1, 0.13 + 0.1 * pulse);
    // Fills up from the attacker towards you: when it is full, the blow falls.
    if (progress < 1) strip(Math.max(0.02, progress), 0.16);
    else strip(1, 0.14);
    for (const side of [-1, 1]) {
      const off = side * (width / 2 - EDGE / 2);
      this.edges
        .next()
        .setPosition((topX + endX) / 2 - dirY * off, (topY + endY) / 2 + dirX * off)
        .setRotation(angle)
        .setDisplaySize(length, EDGE)
        .setTint(COLORS.warning)
        .setAlpha(0.55 + 0.35 * pulse);
    }
    const size = Math.min(1.5, Math.max(0.7, halfWidth / 60));
    const flow = (timeMs * (0.32 + progress * 0.3)) % CHEVRON_EVERY;
    for (let at = flow + 40; at < length - 20; at += CHEVRON_EVERY) {
      this.chevrons
        .next()
        .setPosition(topX + dirX * at, topY + dirY * at)
        .setRotation(angle - Math.PI / 2)
        .setScale(ART_SCALE * size)
        .setTint(COLORS.warning)
        .setAlpha(0.8);
    }
  }

  private drawBombs({ timeMs, alpha }: Frame, run: Run): void {
    const { projection } = this;
    for (const bomb of run.bombs.list) {
      const flown = Math.max(0, Math.min(1, 1 - bomb.leftMs / bomb.flightMs));
      const [markX, markY] = [projection.x(bomb.toX, 0), projection.y(0)];
      const size = (BOMB.radius / MARKER_RADIUS) * ART_SCALE;
      this.markers
        .next()
        .setPosition(markX, markY)
        .setRotation(timeMs * 0.0012)
        .setScale(size)
        .setAlpha(0.75 + 0.25 * Math.sin(timeMs * (0.012 + flown * 0.03)));
      // Closes in on the mark as the bomb comes down.
      this.rings
        .next()
        .setPosition(markX, markY)
        .setScale(size * (1.75 - 0.75 * flown))
        .setTint(COLORS.warning)
        .setAlpha(0.35 + 0.6 * flown);
      const z = lerp(bomb.prevZ, bomb.z, alpha);
      const [x, y] = [projection.x(lerp(bomb.prevX, bomb.x, alpha), z), projection.y(z)];
      const height = Math.sin(flown * Math.PI);
      this.bombShadows.next().setPosition(x + 10, y + 10).setScale(ART_SCALE * (1.6 - height * 0.5)).setAlpha(0.8);
      this.bombs
        .next()
        .setPosition(x, y - height * BOMB_HEIGHT)
        .setRotation(timeMs * 0.006)
        .setScale(ART_SCALE * (1.1 + height * 1));
    }
  }

  private drawShots({ alpha }: Frame, run: Run): void {
    for (const shot of run.enemyShots.list) {
      const z = lerp(shot.prevZ, shot.z, alpha);
      this.shots
        .next()
        .setPosition(this.projection.x(lerp(shot.prevX, shot.x, alpha), z), this.projection.y(z))
        .setScale(ART_SCALE * 1.25 * this.projection.scale(z));
    }
  }
}
