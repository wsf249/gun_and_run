import type Phaser from 'phaser';
import { POWERS } from '../../sim/content/powers';
import type { Run } from '../../sim/run/Run';
import { UI_FONT, onTap } from '../../game/ui/UiLayer';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { COLORS, DEPTH } from './palette';
import { Projection } from './Projection';
import { ensureSheet } from './sheet';
import { addFill, type Sprite } from './sprites';

const BAR_LEFT = 110;
const BAR_RIGHT = LOGICAL_WIDTH - 110;
const BAR_LENGTH = BAR_RIGHT - BAR_LEFT;

/** Kept to one thin strip: time left, crates on the way, powers owned and the pause button. */
export class SprintHud {
  private readonly fill: Sprite;
  private readonly clock: Phaser.GameObjects.Text;
  private readonly slots: Phaser.GameObjects.Text;
  private readonly banner: Phaser.GameObjects.Text;
  private readonly pauseParts: readonly Phaser.GameObjects.GameObject[];
  private readonly all: (Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform)[] = [];
  private placedAt = 0;
  private bannerMs = 0;
  private readonly hint: Phaser.GameObjects.Text;
  private hintMs = 0;
  private shownSlots = '';

  constructor(
    scene: Phaser.Scene,
    private readonly run: Run,
    onPause: () => void,
  ) {
    ensureSheet(scene);
    const text = (x: number, y: number, size: number, color: string): Phaser.GameObjects.Text =>
      scene.add
        .text(x, y, '', {
          fontFamily: UI_FONT,
          fontSize: `${size}px`,
          fontStyle: 'bold',
          color,
          stroke: '#14161a',
          strokeThickness: 6,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(DEPTH.hud);
    const bar = (x: number, width: number, height: number, color: number): Sprite =>
      addFill(scene, color, DEPTH.hud).setPosition(x, 34).setDisplaySize(width, height).setScrollFactor(0);

    const back = bar(LOGICAL_WIDTH / 2, BAR_LENGTH + 8, 18, COLORS.ink).setAlpha(0.8);
    this.fill = bar(BAR_LEFT, 1, 10, COLORS.playerLight).setOrigin(0, 0.5);
    this.all.push(back, this.fill);
    for (const beat of run.mode.beats) {
      const hasCrate = beat.deck.some((id) => id.startsWith('crate'));
      if (hasCrate) this.all.push(bar(this.barX(beat.atMs), 16, 16, COLORS.power).setAngle(45));
    }
    this.clock = text(BAR_LEFT - 56, 34, 30, '#ffffff');
    this.slots = text(LOGICAL_WIDTH / 2, 70, 22, '#ddd6fe');
    this.banner = text(LOGICAL_WIDTH / 2, new Projection().carY + 290, 60, '#ffffff').setVisible(false);
    this.hint = text(LOGICAL_WIDTH / 2, getLayout().height - getLayout().safe.bottom - 70, 38, '#ffffff');

    const button = scene.add
      .rectangle(LOGICAL_WIDTH - 50, 44, 84, 76, COLORS.ink, 0.55)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true });
    onTap(button, onPause);
    const stripes = [-9, 9].map((dx) =>
      addFill(scene, COLORS.white, DEPTH.hud).setPosition(LOGICAL_WIDTH - 50 + dx, 44).setDisplaySize(9, 34).setScrollFactor(0),
    );
    this.pauseParts = [button, ...stripes];
    this.all.push(this.clock, this.slots, button, ...stripes);
    this.applyLayout();
  }

  /** Moves the strip below a notch; also after rotation. */
  applyLayout(): void {
    const { safe } = getLayout();
    for (const part of this.all) part.y += safe.top - this.placedAt;
    this.placedAt = safe.top;
  }

  setPauseVisible(on: boolean): void {
    for (const part of this.pauseParts) {
      (part as unknown as Phaser.GameObjects.Components.Visible).setVisible(on);
    }
  }

  /** One or two words behind the squad, so the road ahead stays clear. */
  announce(words: string, lifeMs: number): void {
    this.bannerMs = lifeMs;
    this.banner.setText(words).setVisible(true).setAlpha(1);
  }

  /** Sits in the thumb zone, where there is nothing else to see. */
  showHint(words: string, lifeMs: number): void {
    this.hintMs = lifeMs;
    this.hint.setText(words);
  }

  update(dtMs: number): void {
    if (this.hintMs > 0) {
      this.hintMs -= dtMs;
      this.hint.setAlpha(Math.max(0, Math.min(1, this.hintMs / 400)));
    }
    const { timeMs, mode, powers } = this.run;
    const total = mode.finale.atMs;
    const share = Math.min(1, timeMs / total);
    this.fill.setDisplaySize(Math.max(1, BAR_LENGTH * share), 10);
    setText(this.clock, timeMs >= total ? '' : String(Math.ceil((total - timeMs) / 1000)));

    const slots = powers.owned.map((id) => `${POWERS[id].displayName} ${powers.level(id)}`).join('   ');
    if (slots !== this.shownSlots) {
      this.shownSlots = slots;
      this.slots.setText(slots);
    }
    if (this.bannerMs > 0) {
      this.bannerMs -= dtMs;
      this.banner.setAlpha(Math.min(1, this.bannerMs / 250)).setVisible(this.bannerMs > 0);
    }
  }

  private barX(timeMs: number): number {
    return BAR_LEFT + (BAR_LENGTH * timeMs) / this.run.mode.finale.atMs;
  }
}

function setText(label: Phaser.GameObjects.Text, text: string): void {
  if (label.text !== text) label.setText(text);
}
