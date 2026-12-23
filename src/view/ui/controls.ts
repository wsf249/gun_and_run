import Phaser from 'phaser';
import { ART_SCALE } from '../art/sheets';
import { COLORS } from '../art/palette';
import { addArt, type Sprite } from '../art/sprites';
import { addPlate, resizePlate, type Plate } from './plates';
import { playSound } from '../../sound';
import { MIN_TOUCH, onTap } from './press';

const SWITCH = { width: 124, height: 58, travel: 33 } as const;

/** On or off. */
export class Toggle extends Phaser.GameObjects.Container {
  private readonly knob: Sprite;
  private readonly lit: Plate;

  constructor(scene: Phaser.Scene, x: number, y: number, private isOn: boolean, onChange: (on: boolean) => void) {
    super(scene, x, y);
    scene.add.existing(this);
    const { width, height } = SWITCH;
    this.lit = addPlate(scene, 'pill', 0, 0, width - 12, height - 14).setTint(COLORS.player);
    this.knob = addArt(scene, 'knob', 0);
    this.add([addPlate(scene, 'groove', 0, 0, width, height), this.lit, this.knob]);
    this.draw(false);
    this.setSize(width + 20, MIN_TOUCH).setInteractive({ useHandCursor: true });
    onTap(this, () => {
      this.isOn = !this.isOn;
      this.draw(true);
      playSound('tap', this.isOn ? 1.3 : 0.85);
      onChange(this.isOn);
    }, true);
  }

  private draw(moves: boolean): void {
    const x = this.isOn ? SWITCH.travel : -SWITCH.travel;
    this.scene.tweens.killTweensOf([this.knob, this.lit]);
    if (!moves) {
      this.knob.setX(x);
      this.lit.setAlpha(Number(this.isOn));
      return;
    }
    this.scene.tweens.add({ targets: this.knob, x, duration: 140, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: this.lit, alpha: Number(this.isOn), duration: 120 });
  }
}

/** From 0 to 1 in steps of a tenth. `onChange` hears every step, `onDone` once the thumb is lifted. */
export class Slider extends Phaser.GameObjects.Container {
  private readonly knob: Sprite;
  private readonly fill: Plate;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly span: number,
    private value: number,
    onChange: (value: number) => void,
    onDone: () => void = () => {},
  ) {
    super(scene, x, y);
    scene.add.existing(this);
    this.fill = addPlate(scene, 'pill', 0, 0, 20, 24).setTint(COLORS.player);
    this.knob = addArt(scene, 'knob', 0);
    this.add([addPlate(scene, 'groove', 0, 0, span + 40, 56).setScale(ART_SCALE, ART_SCALE * 0.7), this.fill, this.knob]);
    this.draw();
    this.setSize(span + MIN_TOUCH, MIN_TOUCH).setInteractive({ useHandCursor: true, draggable: true });
    const follow = (pointer: Phaser.Input.Pointer): void => {
      const local = this.getLocalPoint(pointer.worldX, pointer.worldY).x;
      const next = Math.round(Phaser.Math.Clamp(local / span + 0.5, 0, 1) * 10) / 10;
      if (next === this.value) return;
      this.value = next;
      this.draw();
      onChange(next);
      playSound('tap', 0.8 + next * 0.6);
    };
    this.on('pointerdown', follow);
    this.on('drag', follow);
    this.on('dragend', onDone);
    this.on('pointerup', onDone);
  }

  private draw(): void {
    const { span, value } = this;
    this.knob.x = (value - 0.5) * span;
    const width = Math.max(20, value * span + 14);
    resizePlate(this.fill, width, 22).setX(-span / 2 - 12 + width / 2).setVisible(value > 0);
  }
}
