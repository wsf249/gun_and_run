import Phaser from 'phaser';
import { ART_SCALE, type MenuFrame } from '../art/sheets';
import { addArt, type Sprite } from '../art/sprites';
import { addPlate, type Plate, type PlateFrame } from './plates';
import { MIN_TOUCH, onTap, squash } from './press';
import { INKS, addText, fitText, type Label } from './text';

export type ButtonKind = 'teal' | 'slate' | 'red' | 'purple' | 'off';

export interface ButtonOptions {
  readonly width: number;
  readonly height: number;
  readonly kind?: ButtonKind;
  readonly label?: string;
  readonly size?: number;
  /** A smaller second line. */
  readonly sub?: string;
  readonly icon?: MenuFrame;
  /** Of an icon's drawn size. */
  readonly iconScale?: number;
  readonly flipIcon?: boolean;
  /** What it does has a sound of its own. */
  readonly silent?: boolean;
  readonly onPress: () => void;
}

const GAP = 14;
/** The thick lower edge of a button; what is on it sits above that. */
const LIFT = 5;
const PADDING = 22;
/** Icons are drawn on 76 px but fill about 60. */
const ICON_WIDTH = 62;

/** A chunky plate that gives when pressed. Its colour says what it is for: teal is the way on. */
export class Button extends Phaser.GameObjects.Container {
  private plate: Plate;
  private kind: ButtonKind;
  private readonly label: Label | null;
  private readonly sub: Label | null;
  private readonly icon: Sprite | null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly options: ButtonOptions,
  ) {
    super(scene, x, y);
    scene.add.existing(this);
    const { width, height, kind = 'slate', label, size = 34, sub, icon, iconScale = 0.8, silent = false, onPress } = options;
    this.kind = kind;
    this.plate = this.makePlate();
    this.icon = icon === undefined ? null : addArt(scene, icon, 0).setScale(ART_SCALE * iconScale).setFlipX(options.flipIcon === true);
    this.label = label === undefined ? null : addText(scene, 0, 0, label, size, { originX: 0 });
    this.sub = sub === undefined ? null : addText(scene, 0, 0, sub, Math.max(22, size * 0.5), { originX: 0, color: INKS.white });
    for (const part of [this.icon, this.label, this.sub]) if (part !== null) this.add(part);
    this.arrange();
    this.tone();
    this.setSize(Math.max(width, MIN_TOUCH), Math.max(height, MIN_TOUCH));
    this.setInteractive({ useHandCursor: true });
    squash(this);
    onTap(this, onPress, silent);
  }

  setKind(kind: ButtonKind): this {
    if (kind === this.kind) return this;
    this.kind = kind;
    this.plate.destroy();
    this.plate = this.makePlate();
    this.tone();
    return this;
  }

  setWords(label: string, sub?: string): this {
    this.label?.setText(label);
    if (sub !== undefined) this.sub?.setText(sub);
    this.arrange();
    return this;
  }

  setIconFrame(icon: MenuFrame): this {
    this.icon?.setFrame(icon);
    return this;
  }

  /** What can't be had now is written more quietly. */
  private tone(): void {
    const color = this.kind === 'off' ? INKS.soft : INKS.white;
    this.label?.setColor(color);
    this.sub?.setColor(color);
  }

  private makePlate(): Plate {
    const { width, height } = this.options;
    const frame: PlateFrame = `button_${this.kind}`;
    const plate = addPlate(this.scene, frame, 0, 0, width, height);
    this.addAt(plate, 0);
    return plate;
  }

  /** Icon and words are centred together; words that are too long shrink. */
  private arrange(): void {
    const { icon, label, sub } = this;
    const { width, iconScale = 0.8 } = this.options;
    const iconSpace = icon === null ? 0 : ICON_WIDTH * iconScale;
    const gap = icon !== null && label !== null ? GAP : 0;
    const room = width - PADDING * 2 - iconSpace - gap;
    for (const words of [label, sub]) if (words !== null) fitText(words, room);
    const wordsWidth = Math.max(label?.displayWidth ?? 0, sub?.displayWidth ?? 0);
    const left = -(iconSpace + gap + wordsWidth) / 2;
    icon?.setPosition(left + iconSpace / 2, -LIFT);
    const middle = left + iconSpace + gap + wordsWidth / 2;
    const lineGap = sub === null ? 0 : (label!.displayHeight + sub.displayHeight) / 4 + 1;
    label?.setPosition(middle - label.displayWidth / 2, -LIFT - lineGap);
    sub?.setPosition(middle - sub.displayWidth / 2, -LIFT + lineGap + 2);
  }
}

/** A square button with a picture instead of words. */
export function addIconButton(scene: Phaser.Scene, x: number, y: number, icon: MenuFrame, onPress: () => void, more: Partial<ButtonOptions> = {}): Button {
  return new Button(scene, x, y, { width: 88, height: 88, icon, iconScale: 0.86, onPress, ...more });
}
