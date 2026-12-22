import type Phaser from 'phaser';
import { GAME_WIDTH, gameHeight } from '../constants';
import { UiLayer } from './UiLayer';

const DEPTH = 350;

export class PauseOverlay {
  private readonly ui: UiLayer;

  constructor(scene: Phaser.Scene) {
    this.ui = new UiLayer(scene, DEPTH);
  }

  show(onResume: () => void, onQuit: () => void): void {
    this.hide();
    const cx = GAME_WIDTH / 2;
    const h = gameHeight();
    this.ui.backdrop(0x050608, 0.82);
    this.ui.text(cx, h * 0.36, 'Paused', 42, '#f8fafc');
    this.ui.text(cx, h * 0.36 + 52, 'Press ESC to resume', 20, '#94a3b8');
    this.ui.button(
      cx,
      h * 0.52,
      { width: 260, height: 56, fill: 0x1d4ed8, hoverFill: 0x2563eb, stroke: 0x60a5fa },
      onResume,
    );
    this.ui.text(cx, h * 0.52, 'Resume', 22, '#f8fafc');
    this.ui.button(
      cx,
      h * 0.52 + 84,
      { width: 260, height: 56, fill: 0x334155, hoverFill: 0x3d4f63, stroke: 0x64748b },
      onQuit,
    );
    this.ui.text(cx, h * 0.52 + 84, 'Back to menu', 22, '#f8fafc');
  }

  hide(): void {
    this.ui.clear();
  }
}
