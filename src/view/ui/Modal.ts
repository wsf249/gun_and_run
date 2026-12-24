import Phaser from 'phaser';
import { DEPTH, COLORS } from '../art/palette';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { onBack, panelsOpen } from './back';
import { Button, addIconButton } from './Button';
import { addPlate } from './plates';
import { onTap } from './press';
import { addText } from './text';

export interface ModalOptions {
  readonly title: string;
  readonly width?: number;
  readonly height: number;
  /** Without a way out the panel's own buttons have to close it. */
  readonly closable?: boolean;
  readonly onClose?: () => void;
}

const TITLE_Y = 58;

/**
 * A plate over a darkened screen. Coordinates inside `body` start at the middle of the panel's top
 * edge. The dark takes every tap meant for what is underneath, and closes the panel.
 */
export class Modal {
  readonly body: Phaser.GameObjects.Container;
  readonly height: number;
  private readonly shade: Phaser.GameObjects.Rectangle;
  private readonly forget: () => void;
  private open = true;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: ModalOptions,
  ) {
    const { title, width = 640, height, closable = true } = options;
    // On top of whatever it was opened from.
    const depth = DEPTH.modal + panelsOpen(scene) * 2;
    const { height: screen } = getLayout();
    this.height = height;
    this.shade = scene.add.rectangle(LOGICAL_WIDTH / 2, screen / 2, LOGICAL_WIDTH + 40, screen + 40, COLORS.ink, 0.72).setDepth(depth).setInteractive();
    const plate = addPlate(scene, 'panel', 0, height / 2, width, height).setInteractive();
    this.body = scene.add.container(LOGICAL_WIDTH / 2, Math.round((screen - height) / 2), [plate]).setDepth(depth + 1);
    this.body.add(addText(scene, 0, TITLE_Y, title, 44, { fit: width - 220 }));
    if (closable) {
      this.body.add(addIconButton(scene, width / 2 - 62, TITLE_Y, 'ui_close', () => this.close(), { iconScale: 0.7 }));
      onTap(this.shade, () => this.close());
    }
    this.forget = onBack(scene, () => {
      if (closable) this.close();
    });
    this.shade.setAlpha(0);
    scene.tweens.add({ targets: this.shade, alpha: 1, duration: 120 });
    const { y } = this.body;
    this.body.y = y + 50;
    scene.tweens.add({ targets: this.body, y, duration: 200, ease: 'Back.easeOut' });
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.forget();
    this.options.onClose?.();
    this.shade.disableInteractive();
    // Gone at once for the thumb, a moment later for the eye.
    for (const part of this.body.list) part.disableInteractive();
    this.scene.tweens.add({
      targets: [this.shade, this.body],
      alpha: 0,
      duration: 90,
      onComplete: () => {
        this.shade.destroy();
        this.body.destroy();
      },
    });
  }
}

export interface Question {
  readonly title: string;
  readonly words: string;
  readonly yes: string;
  readonly no: string;
  /** Red, for what can't be undone. */
  readonly danger?: boolean;
  readonly onYes: () => void;
}

export function ask(scene: Phaser.Scene, { title, words, yes, no, danger = false, onYes }: Question): Modal {
  const modal = new Modal(scene, { title, height: 430 });
  modal.body.add(addText(scene, 0, 190, words, 30, { wrap: 540 }));
  const button = (x: number, label: string, kind: 'teal' | 'red' | 'slate', onPress: () => void): void => {
    modal.body.add(new Button(scene, x, 345, { width: 270, height: 104, kind, label, onPress }));
  };
  button(-145, no, 'slate', () => modal.close());
  button(145, yes, danger ? 'red' : 'teal', () => {
    modal.close();
    onYes();
  });
  return modal;
}
