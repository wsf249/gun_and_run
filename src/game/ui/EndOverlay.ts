import type Phaser from 'phaser';
import { GAME_WIDTH, gameHeight } from '../constants';
import { UiLayer } from './UiLayer';

const DEPTH = 380;

/** The three screens that can stop a run: revive offer, death and win. */
export class EndOverlay {
  private readonly ui: UiLayer;

  constructor(scene: Phaser.Scene) {
    this.ui = new UiLayer(scene, DEPTH);
  }

  showRevive(revivesLeft: number, onRevive: () => void, onGiveUp: () => void): void {
    this.showHeading(0x1a0a0c, 'You died', '#fecaca', 0.36);
    this.showSubtitle(`Spend one revive to continue (${revivesLeft} available).`, 0.36);
    this.showButton('Revive', 0.54, 0x14532d, 0x4ade80, onRevive);
    this.showButton('Back to menu', 0.61, 0x334155, 0x64748b, onGiveUp);
  }

  showDeath(onContinue: () => void): void {
    this.showHeading(0x1a0a0c, 'You died', '#fecaca', 0.38);
    this.showSubtitle('Better luck on the next run.', 0.38);
    this.showButton('Back to menu', 0.56, 0x334155, 0x64748b, onContinue);
  }

  showWin(onContinue: () => void): void {
    this.showHeading(0x0c1a14, 'You won!', '#bbf7d0', 0.38);
    this.showSubtitle('All five bosses defeated.', 0.38);
    this.showButton('Back to menu', 0.56, 0x166534, 0x4ade80, onContinue);
  }

  hide(): void {
    this.ui.clear();
  }

  private showHeading(backdrop: number, title: string, color: string, atHeight: number): void {
    this.hide();
    this.ui.backdrop(backdrop, 0.88);
    this.ui.text(GAME_WIDTH / 2, gameHeight() * atHeight, title, 44, color);
  }

  private showSubtitle(text: string, headingAtHeight: number): void {
    this.ui.text(GAME_WIDTH / 2, gameHeight() * headingAtHeight + 56, text, 20, '#94a3b8');
  }

  private showButton(
    label: string,
    atHeight: number,
    fill: number,
    stroke: number,
    onClick: () => void,
  ): void {
    const y = gameHeight() * atHeight;
    this.ui.button(GAME_WIDTH / 2, y, { width: 320, height: 56, fill, stroke }, onClick);
    this.ui.text(GAME_WIDTH / 2, y, label, 22, '#f8fafc');
  }
}
