import type Phaser from 'phaser';
import { ROAD_HALF_WIDTH, SIGHT } from '../../sim/geometry';
import type { LookId } from '../../sim/modes/types';
import { ART_SCALE, propsTexture, roadTexture } from '../art/sheets';
import { LOOKS, type RoadLook } from '../art/looks';
import { DEPTH } from '../art/palette';
import type { Projection } from './Projection';
import type { Sprite } from '../art/sprites';

/** The road picture is cut into thin strips, each drawn as wide as the road is at its distance. */
const STRIP = 16;
const PROP_EVERY = 120;
/** Heat haze: how far the road shimmers sideways at the edge of sight, and where that starts. */
const HAZE_PX = 2.2;
const HAZE_FROM_Z = SIGHT * 0.55;

export class RoadView {
  private readonly strips: Sprite[] = [];
  private readonly props: Sprite[] = [];
  private readonly nearest: number;
  private readonly stripFrames: number;
  private readonly look: RoadLook;

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
    lookId: LookId,
  ) {
    this.look = LOOKS[lookId];
    scene.cameras.main.setBackgroundColor(this.look.ground);
    const road = roadTexture(lookId);
    const texture = scene.textures.get(road);
    const { width, height } = texture.getSourceImage();
    this.stripFrames = Math.floor(height / STRIP);
    for (let i = 0; i < this.stripFrames; i++) {
      if (!texture.has(stripName(i))) texture.add(stripName(i), 0, 0, i * STRIP, width, STRIP);
    }
    // Spare room at both ends hides the screen shake.
    this.nearest = projection.nearestZ - 40;
    const visible = SIGHT + 120 - this.nearest;
    for (let i = 0; i < Math.ceil(visible / STRIP) + 1; i++) {
      this.strips.push(scene.add.image(0, 0, road, stripName(0)).setDepth(DEPTH.road));
    }
    for (let i = 0; i < Math.ceil((visible + 200) / PROP_EVERY) * 2; i++) {
      this.props.push(scene.add.image(0, 0, propsTexture(lookId), this.look.props[0]).setDepth(DEPTH.props));
    }
  }

  update(distance: number, timeMs: number): void {
    const { projection } = this;
    const { props, haze } = this.look;
    const firstRow = Math.floor((this.nearest + distance) / STRIP);
    this.strips.forEach((strip, i) => {
      const row = firstRow + i;
      const z = (row + 0.5) * STRIP - distance;
      const shimmer = haze ? HAZE_PX * Math.max(0, (z - HAZE_FROM_Z) / (SIGHT - HAZE_FROM_Z)) * Math.sin(timeMs * 0.006 + row * 0.9) : 0;
      // The picture's top is further away, so rows count upwards from its bottom.
      strip
        .setFrame(stripName(this.stripFrames - 1 - mod(row, this.stripFrames)), false, false)
        .setPosition(projection.centerX + shimmer, projection.y(z))
        // A little too tall, so neighbours overlap instead of leaving a hairline.
        .setScale(projection.scale(z), projection.lengthScale + 1 / STRIP);
    });

    const firstPlace = Math.floor((this.nearest - 60 + distance) / PROP_EVERY);
    this.props.forEach((prop, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const place = firstPlace + (i >> 1);
      const roll = mod(place * 7 + (side > 0 ? 4 : 0), 97);
      const z = place * PROP_EVERY + (roll % 60) - distance;
      const scale = projection.scale(z) * ART_SCALE;
      prop
        .setFrame(props[mod(place * 3 + (side > 0 ? 5 : 0), props.length)]!, false, false)
        .setVisible(roll % 5 !== 0)
        .setPosition(projection.x(side * (ROAD_HALF_WIDTH + 44 + (roll % 4) * 12), z), projection.y(z))
        .setScale(scale * (0.85 + (roll % 7) * 0.05));
    });
  }
}

const stripName = (index: number): string => `strip${index}`;

function mod(value: number, size: number): number {
  return ((value % size) + size) % size;
}
