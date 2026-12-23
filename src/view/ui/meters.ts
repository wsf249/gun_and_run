import Phaser from 'phaser';
import { COLORS } from '../art/palette';
import { addPlate, resizePlate, type Plate } from './plates';

/** A bar sunk into its plate. The second colour shows what comes on top. x, y is its left end. */
export class Meter extends Phaser.GameObjects.Container {
  private readonly extra: Plate;
  private readonly fill: Plate;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly span: number,
    private readonly thickness = 26,
    color: number = COLORS.player,
    extraColor: number = COLORS.good,
  ) {
    super(scene, x, y);
    scene.add.existing(this);
    this.extra = this.addFill(extraColor);
    this.fill = this.addFill(color);
    this.addAt(addPlate(scene, 'well', span / 2, 0, span, thickness + 8), 0);
    this.set(0);
  }

  /** Both 0 to 1; `extra` is where the second colour ends. */
  set(share: number, extra = share): this {
    this.stretch(this.fill, share);
    this.stretch(this.extra, extra);
    return this;
  }

  private stretch(plate: Plate, share: number): void {
    const inner = this.span - 12;
    const width = Math.max(0, Math.min(1, share)) * inner;
    plate.setVisible(width > 0.5);
    resizePlate(plate, Math.max(width, 18), this.thickness - 4).setX(6 + Math.max(width, 18) / 2);
  }

  private addFill(color: number): Plate {
    const plate = addPlate(this.scene, 'pill', 0, 0, 20, this.thickness - 4).setTint(color);
    this.add(plate);
    return plate;
  }
}

/** One block per level. x, y is the middle of the first. */
export class Pips extends Phaser.GameObjects.Container {
  private readonly blocks: readonly Plate[];

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    count: number,
    private readonly lit: number = COLORS.player,
    width = 40,
    height = 22,
  ) {
    super(scene, x, y);
    scene.add.existing(this);
    this.blocks = Array.from({ length: count }, (_, i) => addPlate(scene, 'block', i * (width + 5), 0, width, height));
    this.add([...this.blocks]);
  }

  /** `next` levels after the owned ones light up in white. */
  set(level: number, next = 0): this {
    this.blocks.forEach((block, i) => block.setTint(i < level ? this.lit : i < level + next ? COLORS.white : COLORS.plateDark));
    return this;
  }
}
