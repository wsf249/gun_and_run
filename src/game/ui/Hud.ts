import type Phaser from 'phaser';
import { getLayout } from '../../view/layout';
import { GAME_WIDTH } from '../constants';
import { UI_FONT, onTap } from './UiLayer';

const DEPTH = 200;

const PAUSE_BTN_W = 92;
const PAUSE_BTN_H = 34;
const PAUSE_FILL = 0x334155;
const PAUSE_HOVER_FILL = 0x3d4f63;

/** Bottom-right vertical HP bar (numeric HP is in the stats text). */
const HP_BAR_MARGIN = 20;
const HP_BAR_W = 16;
const HP_BAR_H = 200;
const HP_BAR_INSET = 2;

const TOAST_MS = 1800;

export interface HudValues {
  readonly souls: number;
  readonly runMs: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly gunDps: number;
  readonly critChance: number;
  readonly critMultiplier: number;
  readonly armor: number;
  readonly speed: number;
  /** One line per owned power, or empty. */
  readonly powers: string;
}

function formatRunTime(elapsedMs: number): string {
  const totalSec = Math.floor(elapsedMs / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** Redrawing a Text re-rasterizes and re-uploads it, so only do it for new content. */
function setTextIfChanged(target: Phaser.GameObjects.Text, content: string): void {
  if (target.text !== content) target.setText(content);
}

/** In-run display: stats, powers, HP bar, pause button and short notices. */
export class Hud {
  private readonly stats: Phaser.GameObjects.Text;
  private readonly powers: Phaser.GameObjects.Text;
  private readonly hpFrame: Phaser.GameObjects.Rectangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly pauseBtn: Phaser.GameObjects.Rectangle;
  private readonly pauseLabel: Phaser.GameObjects.Text;
  private readonly toast: Phaser.GameObjects.Text;

  constructor(
    private readonly scene: Phaser.Scene,
    onPause: () => void,
  ) {
    const text = (size: number, color: string, align: string): Phaser.GameObjects.Text =>
      scene.add
        .text(0, 0, '', { fontFamily: UI_FONT, fontSize: `${size}px`, color, align })
        .setDepth(DEPTH + 1);

    this.stats = text(22, '#f2f4f8', 'right').setOrigin(1, 0);
    this.powers = text(18, '#dce3ee', 'left');
    this.hpFrame = scene.add
      .rectangle(0, 0, HP_BAR_W, HP_BAR_H, 0x0f172a, 0.92)
      .setStrokeStyle(2, 0x475569, 1)
      .setOrigin(1, 1)
      .setDepth(DEPTH);
    this.hpFill = scene.add
      .rectangle(0, 0, HP_BAR_W - HP_BAR_INSET * 2, 1, 0x34d399, 1)
      .setOrigin(1, 1)
      .setDepth(DEPTH + 1);
    this.pauseBtn = scene.add
      .rectangle(0, 0, PAUSE_BTN_W, PAUSE_BTN_H, PAUSE_FILL, 1)
      .setStrokeStyle(2, 0x64748b, 1)
      .setInteractive({ useHandCursor: true })
      .setDepth(DEPTH)
      .on('pointerover', () => this.pauseBtn.setFillStyle(PAUSE_HOVER_FILL, 1))
      .on('pointerout', () => this.pauseBtn.setFillStyle(PAUSE_FILL, 1));
    onTap(this.pauseBtn, onPause);
    this.pauseLabel = text(17, '#e2e8f0', 'center').setOrigin(0.5).setText('Pause');
    this.toast = text(28, '#86efac', 'center')
      .setOrigin(0.5)
      .setStroke('#052e16', 5)
      .setVisible(false);

    this.applyLayout();
  }

  /** Positions everything for the current height and safe area. */
  applyLayout(): void {
    const { height, safe } = getLayout();
    const pauseX = 24 + safe.left + PAUSE_BTN_W / 2;
    const pauseY = 12 + safe.top + PAUSE_BTN_H / 2;
    this.pauseBtn.setPosition(pauseX, pauseY);
    this.pauseLabel.setPosition(pauseX, pauseY);
    this.powers.setPosition(24 + safe.left, 12 + safe.top + PAUSE_BTN_H + 10);
    this.stats.setPosition(GAME_WIDTH - 24 - safe.right, 20 + safe.top);
    const barX = GAME_WIDTH - HP_BAR_MARGIN - safe.right;
    const barY = height - HP_BAR_MARGIN - safe.bottom;
    this.hpFrame.setPosition(barX, barY);
    this.hpFill.setPosition(barX - HP_BAR_INSET, barY - HP_BAR_INSET);
    this.toast.setPosition(GAME_WIDTH / 2, height * 0.3);
  }

  update(v: HudValues): void {
    const critDmg = v.critMultiplier % 1 === 0 ? v.critMultiplier : v.critMultiplier.toFixed(2);
    setTextIfChanged(
      this.stats,
      [
        `Souls ${v.souls}`,
        formatRunTime(v.runMs),
        `HP ${(Math.floor(v.hp * 10) / 10).toFixed(1)} / ${v.maxHp}`,
        `Max Gun DPS ${Math.round(v.gunDps)}`,
        `Crit Chance ${Math.round(v.critChance * 100)}%`,
        `Crit Damage x${critDmg}`,
        `Armor ${v.armor}`,
        `Speed ${Math.round(v.speed)}`,
      ].join('\n'),
    );
    setTextIfChanged(this.powers, v.powers.length > 0 ? `Powers\n${v.powers}` : '');

    const ratio = Math.min(1, Math.max(0, v.hp / Math.max(1, v.maxHp)));
    this.hpFill.setSize(HP_BAR_W - HP_BAR_INSET * 2, (HP_BAR_H - HP_BAR_INSET * 2) * ratio);
    this.hpFill.setFillStyle(ratio < 0.28 ? 0xf87171 : ratio < 0.55 ? 0xfbbf24 : 0x34d399, 1);
  }

  setPauseVisible(visible: boolean): void {
    this.pauseBtn.setVisible(visible).setFillStyle(PAUSE_FILL, 1);
    this.pauseLabel.setVisible(visible);
  }

  /** Short notice that fades by itself; a new one replaces the old. */
  showToast(message: string): void {
    this.scene.tweens.killTweensOf(this.toast);
    this.toast.setText(message).setAlpha(1).setVisible(true);
    this.scene.tweens.add({
      targets: this.toast,
      alpha: 0,
      duration: TOAST_MS,
      ease: 'Cubic.easeIn',
      onComplete: () => this.toast.setVisible(false),
    });
  }
}
