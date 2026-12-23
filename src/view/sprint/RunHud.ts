import type Phaser from 'phaser';
import { BOSS_NAMES, type BossId } from '../../sim/content/enemies';
import type { Run } from '../../sim/run/Run';
import { UI_FONT, onTap } from '../../game/ui/UiLayer';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { ART_SCALE } from './art';
import { COLORS, DEPTH } from './palette';
import { PowerIcons } from './PowerIcons';
import { Projection } from './Projection';
import { addArt, addFill, type Sprite } from './sprites';

const BAR_LEFT = 110;
const BAR_RIGHT = LOGICAL_WIDTH - 110;
const BAR_LENGTH = BAR_RIGHT - BAR_LEFT;
const BAR_Y = 34;
const BOSS_NAME_Y = 30;
const BOSS_BAR_Y = 66;
/** Between two parts of a boss's bar. */
const NOTCH = 6;
/** No boss has more parts than this. */
const MOST_SECTIONS = 4;
const BOSS_BANNER_MS = 1900;

type Item = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.Visible;

/** Kept to one thin strip: how far the run has come, or the boss in its way. Also powers and pause. */
export class RunHud {
  private readonly fill: Sprite;
  private readonly side: Phaser.GameObjects.Text;
  private readonly icons: PowerIcons;
  private readonly banner: Phaser.GameObjects.Text;
  private readonly pauseParts: readonly Item[];
  /** Shown while the road goes on, and the boss's name and health while it doesn't. */
  private readonly roadParts: Item[] = [];
  private readonly bossName: Phaser.GameObjects.Text;
  private readonly bossBack: Sprite;
  private readonly bossBars: readonly Sprite[];
  private readonly arrival: { readonly strip: Sprite; readonly lines: readonly Sprite[]; readonly name: Phaser.GameObjects.Text };
  private readonly all: Item[] = [];
  private placedAt = 0;
  private bannerMs = 0;
  private arrivalMs = 0;
  /** What the health bar shows, sinking towards what is left. */
  private readonly shownHealth = new Array<number>(MOST_SECTIONS).fill(1);
  private readonly hint: Phaser.GameObjects.Text;
  private hintMs = 0;
  private hintSways = false;
  private timeMs = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly run: Run,
    onPause: () => void,
  ) {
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
    const bar = (x: number, y: number, width: number, height: number, color: number): Sprite =>
      addFill(scene, color, DEPTH.hud).setPosition(x, y).setDisplaySize(width, height).setScrollFactor(0);

    const back = bar(LOGICAL_WIDTH / 2, BAR_Y, BAR_LENGTH + 8, 18, COLORS.ink).setAlpha(0.8);
    this.fill = bar(BAR_LEFT, BAR_Y, 1, 10, COLORS.playerLight).setOrigin(0, 0.5);
    this.roadParts.push(back, this.fill);
    const { mode } = run;
    if (mode.lengthMs !== null) {
      const at = (ms: number): number => BAR_LEFT + (BAR_LENGTH * ms) / mode.lengthMs!;
      for (const beat of mode.finale === null ? [] : mode.beats) {
        if (beat.deck.some((id) => id.startsWith('crate'))) this.roadParts.push(bar(at(beat.atMs), BAR_Y, 16, 16, COLORS.power).setAngle(45));
      }
      for (const { atMs } of mode.meetings) this.roadParts.push(this.eliteMark(scene, at(atMs)));
    } else if (mode.rota !== null) {
      this.roadParts.push(this.eliteMark(scene, BAR_RIGHT));
    }
    this.side = text(BAR_LEFT - 56, BAR_Y, 30, '#ffffff');
    this.roadParts.push(this.side);

    this.bossName = text(LOGICAL_WIDTH / 2, BOSS_NAME_Y, 34, '#ffb199');
    this.bossBack = bar(LOGICAL_WIDTH / 2, BOSS_BAR_Y, BAR_LENGTH + 8, 28, COLORS.ink).setAlpha(0.85);
    this.bossBars = Array.from({ length: MOST_SECTIONS }, () => bar(0, BOSS_BAR_Y, 1, 18, COLORS.bad).setOrigin(0, 0.5));

    this.icons = new PowerIcons(scene, run);
    const { carY } = new Projection();
    this.banner = text(LOGICAL_WIDTH / 2, carY + 290, 60, '#ffffff').setVisible(false);
    this.hint = text(LOGICAL_WIDTH / 2, getLayout().height - getLayout().safe.bottom - 70, 38, '#ffffff');
    const arrivalY = carY * 0.62;
    this.arrival = {
      strip: bar(LOGICAL_WIDTH / 2, arrivalY, LOGICAL_WIDTH, 128, COLORS.ink).setAlpha(0.78),
      lines: [-64, 64].map((dy) => bar(LOGICAL_WIDTH / 2, arrivalY + dy, LOGICAL_WIDTH, 6, COLORS.bad)),
      name: text(LOGICAL_WIDTH / 2, arrivalY, 78, '#ffffff'),
    };

    const button = scene.add
      .rectangle(LOGICAL_WIDTH - 50, 44, 84, 76, COLORS.ink, 0.55)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true });
    onTap(button, onPause);
    const stripes = [-9, 9].map((dx) => bar(LOGICAL_WIDTH - 50 + dx, 44, 9, 34, COLORS.white));
    this.pauseParts = [button, ...stripes];
    this.all.push(...this.roadParts, ...this.pauseParts, this.bossName, this.bossBack, ...this.bossBars);
    this.applyLayout();
    this.update(0);
  }

  /** Moves the strip below a notch; also after rotation. */
  applyLayout(): void {
    const { safe } = getLayout();
    for (const part of this.all) part.y += safe.top - this.placedAt;
    this.placedAt = safe.top;
    this.icons.setTop(safe.top);
  }

  setPauseVisible(on: boolean): void {
    for (const part of this.pauseParts) part.setVisible(on);
  }

  /** One or two words behind the squad, so the road ahead stays clear. */
  announce(words: string, lifeMs: number): void {
    this.bannerMs = lifeMs;
    this.banner.setText(words).setVisible(true).setAlpha(1);
  }

  /** The name of whoever just turned up, right across the road. */
  announceBoss(id: BossId): void {
    this.arrivalMs = BOSS_BANNER_MS;
    this.arrival.name.setText(BOSS_NAMES[id].toUpperCase());
    this.bossName.setText(BOSS_NAMES[id]);
    this.shownHealth.fill(0);
  }

  /** Sits in the thumb zone, where there is nothing else to see. */
  showHint(words: string, lifeMs: number, sways = false): void {
    this.hintMs = lifeMs;
    this.hintSways = sways;
    this.hint.setText(words);
  }

  /** Done, or no longer needed. */
  endHint(): void {
    this.hintMs = Math.min(this.hintMs, 300);
  }

  update(dtMs: number): void {
    this.timeMs += dtMs;
    this.hintMs = Math.max(0, this.hintMs - dtMs);
    this.hint
      .setAlpha(Math.min(1, this.hintMs / 300))
      .setX(LOGICAL_WIDTH / 2 + (this.hintSways ? Math.sin(this.timeMs * 0.005) * 90 : 0));
    this.showRoad();
    this.showBoss(dtMs);
    this.icons.update();
    if (this.bannerMs > 0) {
      this.bannerMs -= dtMs;
      this.banner.setAlpha(Math.min(1, this.bannerMs / 250)).setVisible(this.bannerMs > 0);
    }
  }

  private showRoad(): void {
    const { run } = this;
    const on = run.bosses.fight === null;
    for (const part of this.roadParts) part.setVisible(on);
    if (!on) return;
    this.fill.setDisplaySize(Math.max(1, BAR_LENGTH * run.progress), 10);
    const { mode, timeMs } = run;
    if (mode.id === 'endless') setText(this.side, `${run.metres}m`);
    else if (mode.finale === null) setText(this.side, mode.stage === null ? '' : `${mode.stage}`);
    else setText(this.side, timeMs >= mode.finale.atMs ? '' : clockText(Math.ceil((mode.finale.atMs - timeMs) / 1000)));
  }

  private showBoss(dtMs: number): void {
    const { fight } = this.run.bosses;
    const on = fight !== null;
    this.bossName.setVisible(on);
    this.bossBack.setVisible(on);
    const sections = fight?.sections ?? [];
    const full = sections.reduce((sum, s) => sum + s.full, 0);
    let x = BAR_LEFT;
    this.bossBars.forEach((bar, i) => {
      const section = sections[i];
      bar.setVisible(section !== undefined);
      if (section === undefined) return;
      const length = (BAR_LENGTH * section.full) / full - NOTCH;
      const share = fight!.phase === 'dying' ? 0 : section.left / section.full;
      // Fills up while it arrives, then follows the hits closely.
      const shown = this.shownHealth[i]!;
      this.shownHealth[i] = shown + (share - shown) * Math.min(1, dtMs / (share > shown ? 420 : 90));
      bar.setPosition(x + NOTCH / 2, bar.y).setDisplaySize(Math.max(1, length * this.shownHealth[i]!), 18);
      x += length + NOTCH;
    });

    this.arrivalMs = Math.max(0, this.arrivalMs - dtMs);
    const age = BOSS_BANNER_MS - this.arrivalMs;
    const { strip, lines, name } = this.arrival;
    const showing = this.arrivalMs > 0;
    for (const part of [strip, ...lines, name]) part.setVisible(showing);
    if (!showing) return;
    const open = Math.min(1, age / 160) * Math.min(1, this.arrivalMs / 220);
    strip.setDisplaySize(LOGICAL_WIDTH, 128 * open);
    lines.forEach((line, i) => line.setY(strip.y + (i === 0 ? -64 : 64) * open));
    name.setAlpha(open).setX(LOGICAL_WIDTH / 2 + Math.max(0, 1 - age / 260) ** 2 * 420);
  }

  private eliteMark(scene: Phaser.Scene, x: number): Sprite {
    return addArt(scene, 'ui_elite', DEPTH.hud + 0.1).setPosition(x, BAR_Y).setScale(ART_SCALE * 0.62).setScrollFactor(0);
  }
}

function setText(label: Phaser.GameObjects.Text, text: string): void {
  if (label.text !== text) label.setText(text);
}

/** Seconds alone when there is less than a minute to go. */
function clockText(seconds: number): string {
  return seconds < 100 ? String(seconds) : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
