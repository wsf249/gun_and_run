import type Phaser from 'phaser';
import { MIN_LOGICAL_HEIGHT } from '../../view/layout';
import { GAME_WIDTH, gameHeight } from '../constants';
import { formatPowerUpgradeHint, getPower } from '../powers/definitions';
import type { PowerRuntime } from '../powers/PowerRuntime';
import type { DraftKey } from '../input/PlayerInput';
import { UiLayer } from './UiLayer';

const DEPTH = 400;
const CHOICES = 3;
const ROW_H = 178;
const ROW_TEXT_X = GAME_WIDTH / 2 - 290;
const ROW_TEXT_W = 560;

/** Three-choice power draft. Applies the pick itself, then calls `onDone`. */
export class DraftOverlay {
  private readonly ui: UiLayer;
  private choices: ReturnType<PowerRuntime['sampleDraftOptions']> = [];

  constructor(
    scene: Phaser.Scene,
    private readonly powers: PowerRuntime,
    private readonly onDone: () => void,
  ) {
    this.ui = new UiLayer(scene, DEPTH);
  }

  open(): void {
    this.choices = this.powers.sampleDraftOptions(CHOICES);
    this.build();
  }

  hide(): void {
    this.choices = [];
    this.ui.clear();
  }

  handleKey(key: DraftKey | null): void {
    if (key === null) return;
    if (key === 'reroll') this.reroll();
    else this.pick(key);
  }

  private pick(index: number): void {
    const id = this.choices[index];
    if (id === undefined) return;
    this.powers.incrementPower(id);
    this.hide();
    this.onDone();
  }

  private reroll(): void {
    if (this.powers.trySpendReroll()) {
      this.open();
    }
  }

  private build(): void {
    this.ui.clear();
    const cx = GAME_WIDTH / 2;
    const top = (gameHeight() - MIN_LOGICAL_HEIGHT) / 2;
    this.ui.backdrop(0x0b0d12, 0.78);
    this.ui.text(cx, top + 160, 'Choose a power', 34, '#f8fafc');
    this.ui.text(cx, top + 212, 'Keys 1–3 pick a row   •   R rerolls choices', 18, '#94a3b8');
    this.choices.forEach((_, index) => this.buildRow(index, top + 312 + index * ROW_H));

    const left = this.powers.rerollsRemaining;
    const style =
      left > 0
        ? { fill: 0x3b2f6b, hoverFill: 0x4c3d8f, stroke: 0xa78bfa }
        : { fill: 0x334155, fillAlpha: 0.85, stroke: 0x64748b };
    const y = top + 1140;
    this.ui.button(cx, y, { width: 280, height: 56, ...style }, () => this.reroll());
    const label = left > 0 ? `Reroll (${left} left)` : 'No rerolls left';
    this.ui.text(cx, y, label, 20, left > 0 ? '#ede9fe' : '#94a3b8');
  }

  private buildRow(index: number, centerY: number): void {
    const id = this.choices[index]!;
    const def = getPower(id);
    const level = this.powers.getLevel(id);
    const wordWrap = { width: ROW_TEXT_W };

    this.ui.button(
      GAME_WIDTH / 2,
      centerY,
      {
        width: 620,
        height: ROW_H - 22,
        fill: 0x1e293b,
        fillAlpha: 0.95,
        hoverFill: 0x334155,
        stroke: 0x475569,
      },
      () => this.pick(index),
    );

    const progress = level === 0 ? '(new)' : `(Lvl ${level} → ${level + 1})`;
    const header = `${index + 1}. ${def.displayName} ${progress}`;
    this.ui.text(ROW_TEXT_X, centerY - 58, header, 22, '#f1f5f9', { wordWrap }).setOrigin(0);
    const desc = this.ui
      .text(ROW_TEXT_X, centerY - 22, def.description, 17, '#cbd5e1', { wordWrap })
      .setOrigin(0);

    const hint = formatPowerUpgradeHint(id, level);
    if (hint.length > 0) {
      const hintY = desc.y + desc.height + 6;
      this.ui.text(ROW_TEXT_X, hintY, hint, 15, '#7dd3fc', { wordWrap, lineSpacing: 2 }).setOrigin(0);
    }
  }
}
