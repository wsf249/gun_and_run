import type Phaser from 'phaser';
import { GAME_WIDTH, gameHeight } from '../constants';

export const UI_FONT = 'system-ui, Segoe UI, sans-serif';

export interface ButtonStyle {
  readonly width: number;
  readonly height: number;
  readonly fill: number;
  readonly fillAlpha?: number;
  readonly hoverFill?: number;
  readonly stroke: number;
}

/** A disposable group of overlay objects: build it, then `clear()` removes everything. */
export class UiLayer {
  private readonly nodes: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
  ) {}

  clear(): void {
    for (const node of this.nodes) {
      node.destroy();
    }
    this.nodes.length = 0;
  }

  /** Full-screen dim that also swallows taps meant for things underneath. */
  backdrop(color: number, alpha: number): void {
    const h = gameHeight();
    this.nodes.push(
      this.scene.add
        .rectangle(GAME_WIDTH / 2, h / 2, GAME_WIDTH, h, color, alpha)
        .setInteractive()
        .setDepth(this.depth),
    );
  }

  text(
    x: number,
    y: number,
    content: string,
    fontSize: number,
    color: string,
    style: Phaser.Types.GameObjects.Text.TextStyle = {},
  ): Phaser.GameObjects.Text {
    const label = this.scene.add
      .text(x, y, content, { fontFamily: UI_FONT, fontSize: `${fontSize}px`, color, ...style })
      .setOrigin(0.5)
      .setDepth(this.depth + 2);
    this.nodes.push(label);
    return label;
  }

  button(x: number, y: number, style: ButtonStyle, onClick: () => void): void {
    const alpha = style.fillAlpha ?? 1;
    const rect = this.scene.add
      .rectangle(x, y, style.width, style.height, style.fill, alpha)
      .setStrokeStyle(2, style.stroke, 1)
      .setInteractive({ useHandCursor: true })
      .setDepth(this.depth + 1);
    onTap(rect, onClick);
    if (style.hoverFill !== undefined) {
      const hover = style.hoverFill;
      rect.on('pointerover', () => rect.setFillStyle(hover, alpha));
      rect.on('pointerout', () => rect.setFillStyle(style.fill, alpha));
    }
    this.nodes.push(rect);
  }
}

/**
 * Fires only when the press also began on the target. Overlays pop up mid-drag, and lifting the
 * steering thumb must not pick whatever appeared under it.
 */
export function onTap(target: Phaser.GameObjects.GameObject, onClick: () => void): void {
  let pressed = false;
  target.on('pointerdown', () => {
    pressed = true;
  });
  target.on('pointerout', () => {
    pressed = false;
  });
  target.on('pointerup', () => {
    if (!pressed) return;
    pressed = false;
    onClick();
  });
}
