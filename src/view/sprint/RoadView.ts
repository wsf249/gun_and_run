import type Phaser from 'phaser';
import { ROAD_HALF_WIDTH, SIGHT } from '../../sim/geometry';
import { ART_SCALE, ROAD, type PropFrame } from './art';
import { COLORS, DEPTH } from './palette';
import type { Projection } from './Projection';
import { addArt, type Sprite } from './sprites';

/** The road picture is cut into thin strips, each drawn as wide as the road is at its distance. */
const STRIP = 16;
const PROP_EVERY = 120;
/** Props repeat after this many places; odd, so the two sides never line up the same way. */
const PROPS: readonly PropFrame[] = ['rock', 'cactus', 'bones', 'cactus', 'tyres', 'rock', 'sign', 'cactus', 'wreck', 'rock', 'cactus'];

export class RoadView {
  private readonly strips: Sprite[] = [];
  private readonly props: Sprite[] = [];
  private readonly nearest: number;
  private readonly stripFrames: number;

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
  ) {
    scene.cameras.main.setBackgroundColor(COLORS.ground);
    const texture = scene.textures.get(ROAD);
    const { width, height } = texture.getSourceImage();
    this.stripFrames = Math.floor(height / STRIP);
    for (let i = 0; i < this.stripFrames; i++) {
      if (!texture.has(stripName(i))) texture.add(stripName(i), 0, 0, i * STRIP, width, STRIP);
    }
    // Spare room at both ends hides the screen shake.
    this.nearest = projection.nearestZ - 40;
    const visible = SIGHT + 120 - this.nearest;
    for (let i = 0; i < Math.ceil(visible / STRIP) + 1; i++) {
      this.strips.push(scene.add.image(0, 0, ROAD, stripName(0)).setDepth(DEPTH.road));
    }
    for (let i = 0; i < Math.ceil((visible + 200) / PROP_EVERY) * 2; i++) {
      this.props.push(addArt(scene, 'rock', DEPTH.props));
    }
  }

  update(distance: number): void {
    const { projection } = this;
    const firstRow = Math.floor((this.nearest + distance) / STRIP);
    this.strips.forEach((strip, i) => {
      const row = firstRow + i;
      const z = (row + 0.5) * STRIP - distance;
      // The picture's top is further away, so rows count upwards from its bottom.
      strip
        .setFrame(stripName(this.stripFrames - 1 - mod(row, this.stripFrames)), false, false)
        .setPosition(projection.centerX, projection.y(z))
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
        .setFrame(PROPS[mod(place * 3 + (side > 0 ? 5 : 0), PROPS.length)]!, false, false)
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
