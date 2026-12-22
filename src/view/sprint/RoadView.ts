import Phaser from 'phaser';
import { ROAD_HALF_WIDTH, SIGHT } from '../../sim/geometry';
import { COLORS, DEPTH } from './palette';
import type { Projection } from './Projection';
import { addFill, addSprite, type Sprite } from './sprites';

const DASH_EVERY = 130;
const DASH_LENGTH = 56;
const ROCK_EVERY = 74;
const LANE_LINES = [-ROAD_HALF_WIDTH / 3, ROAD_HALF_WIDTH / 3];

/** The road itself never changes; dashes and roadside stones slide over it to show speed. */
export class RoadView {
  private readonly dashes: Sprite[] = [];
  private readonly rocks: Sprite[] = [];
  private readonly rows: number;
  private readonly rockRows: number;

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
  ) {
    const far = SIGHT + 60;
    const near = projection.nearestZ - 20;
    const edge = (z: number, side: number, extra: number): Phaser.Math.Vector2 =>
      new Phaser.Math.Vector2(projection.x(side * (ROAD_HALF_WIDTH + extra), z), projection.y(z));
    scene.cameras.main.setBackgroundColor(COLORS.ground);
    const quad = (extra: number): Phaser.Math.Vector2[] => [
      edge(far, -1, extra),
      edge(far, 1, extra),
      edge(near, 1, extra),
      edge(near, -1, extra),
    ];
    scene.add
      .graphics()
      .setDepth(DEPTH.roadside)
      .fillStyle(COLORS.roadEdge)
      .fillPoints(quad(9), true)
      .fillStyle(COLORS.road)
      .fillPoints(quad(0), true);

    this.rows = Math.ceil((far - near) / DASH_EVERY) + 1;
    this.rockRows = Math.ceil((far - near) / ROCK_EVERY) + 1;
    for (let i = 0; i < this.rows * LANE_LINES.length; i++) {
      this.dashes.push(addFill(scene, COLORS.dash, DEPTH.marks));
    }
    for (let i = 0; i < this.rockRows * 2; i++) {
      this.rocks.push(addSprite(scene, 'dot', DEPTH.marks).setTint(i % 3 === 0 ? 0x565047 : 0x7d7466));
    }
  }

  update(distance: number): void {
    const { projection } = this;
    const near = projection.nearestZ - DASH_LENGTH;
    this.dashes.forEach((dash, i) => {
      const row = Math.floor(i / LANE_LINES.length);
      const z = near + mod(row * DASH_EVERY - distance, this.rows * DASH_EVERY);
      const scale = projection.scale(z);
      dash
        .setPosition(projection.x(LANE_LINES[i % LANE_LINES.length]!, z), projection.y(z))
        .setDisplaySize(7 * scale, DASH_LENGTH * projection.lengthScale);
    });
    this.rocks.forEach((rock, i) => {
      const z = near + mod(i * (ROCK_EVERY / 2) - distance, this.rockRows * ROCK_EVERY);
      const side = i % 2 === 0 ? -1 : 1;
      rock
        .setPosition(projection.x(side * (ROAD_HALF_WIDTH + 20 + ((i * 37) % 38)), z), projection.y(z))
        .setScale(0.4 + ((i * 13) % 10) / 12);
    });
  }
}

function mod(value: number, size: number): number {
  return ((value % size) + size) % size;
}
