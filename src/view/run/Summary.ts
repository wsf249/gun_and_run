import Phaser from 'phaser';
import { canBuyAny, nextStage, type RunOutcome } from '../../save/progress';
import type { SaveData } from '../../save/SaveData';
import type { CarId } from '../../sim/content/cars';
import { BOSS_NAMES } from '../../sim/content/enemies';
import { LAST_STAGE, getStage } from '../../sim/modes/campaign';
import type { ModeConfig } from '../../sim/modes/types';
import type { RunResult } from '../../sim/run/Run';
import { playSound } from '../../sound';
import { COLORS, DEPTH } from '../art/palette';
import { ART_SCALE, type MenuFrame } from '../art/sheets';
import { addArt } from '../art/sprites';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { CarPicture } from '../menu/CarPicture';
import { drawWall } from '../menu/wall';
import { iconFor, wordsFor } from '../menu/unlocks';
import { Button, type ButtonOptions } from '../ui/Button';
import { Meter } from '../ui/meters';
import { addPlate } from '../ui/plates';
import { INKS, addText, clockText, count } from '../ui/text';
import { damageBars } from './damageBars';

export interface SummaryInfo {
  readonly result: RunResult;
  readonly mode: ModeConfig;
  readonly car: CarId;
  readonly outcome: RunOutcome;
  /** With this run already in it. */
  readonly save: SaveData;
}

export interface SummaryActions {
  readonly again: () => void;
  /** Set when there is a next stage to go to. */
  readonly next: (() => void) | null;
  readonly garage: () => void;
  readonly upgrades: () => void;
  /** Set where the store has something for another try. */
  readonly store: (() => void) | null;
}

const WIDTH = 684;
const LEFT = -WIDTH / 2;
const MOST_BARS = 5;
const BAR_ROW = 46;
const HEIGHTS = { title: 236, close: 104, tiles: 104, damage: 78, scrap: 104, next: 132, main: 126, links: 92 } as const;
const MOST_GAP = 34;
const COUNT_MS = 800;
/** A thumb still busy steering must not press anything. */
const DEAF_MS = 350;

function titleOf({ result, mode }: SummaryInfo): string {
  if (result.stage === LAST_STAGE && result.won) return 'The road is yours!';
  if (result.stage !== null && result.won) return 'Stage clear!';
  if (result.mode === 'endless') return 'End of the road';
  if (result.reason === 'wrecked') return 'Car wrecked';
  const lines = mode.finale?.lines ?? 0;
  return result.linesBroken >= lines ? 'Breakthrough!' : 'Charge over';
}

/** The big line, and a smaller one under it that is green when it is good news. */
function headlineOf({ result, outcome }: SummaryInfo): readonly [big: string, small: string, good: boolean] {
  const { bestBefore, isBest } = outcome;
  if (result.stage !== null) {
    const { name } = getStage(result.stage);
    if (!result.won) return [name, `Stage ${result.stage} of ${LAST_STAGE}`, false];
    const time = clockText(result.timeMs);
    if (bestBefore === null) return [name, `Stage ${result.stage} beaten in ${time}`, false];
    return [name, isBest ? `New best time: ${time}` : `${time}, best ${clockText(bestBefore)}`, isBest];
  }
  const unit = result.mode === 'endless' ? ' m' : '';
  const big = `${count(result.score)}${unit}`;
  if (isBest) return [big, bestBefore === null ? 'Your first best!' : `New best! It was ${count(bestBefore)}${unit}`, true];
  return [big, `Best: ${count(bestBefore ?? 0)}${unit}`, false];
}

/** How the run went, what it paid and what it brought closer. */
export class Summary {
  private readonly box: Phaser.GameObjects.Container;
  private deafUntil = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.box = scene.add.container(LOGICAL_WIDTH / 2, 0).setDepth(DEPTH.overlay);
  }

  show(info: SummaryInfo, actions: SummaryActions): void {
    const { scene } = this;
    const { result, mode, save, car } = info;
    const { height, safe } = getLayout();
    this.deafUntil = scene.time.now + DEAF_MS;
    if (result.won) playSound('win');
    else if (result.mode !== 'endless') playSound('loss');
    const shade = scene.add.rectangle(0, height / 2, LOGICAL_WIDTH + 40, height + 40, COLORS.garage).setInteractive();
    const dim = scene.add.rectangle(0, height / 2, LOGICAL_WIDTH + 40, height + 40, COLORS.plateDark, 0.72);
    this.box.add([shade, drawWall(scene, 0, height).setX(-LOGICAL_WIDTH / 2), dim]);

    const bars = damageBars(result.stats.damage, car, MOST_BARS);
    const missed = !result.won && mode.id === 'campaign';
    const sections: (readonly [number, (y: number) => void])[] = [
      [HEIGHTS.title, (y) => this.title(info, y)],
      ...(missed ? [[HEIGHTS.close, (y: number) => this.closeness(info, y)] as const] : []),
      [HEIGHTS.tiles, (y) => this.tiles(info, y)],
      [HEIGHTS.damage + bars.length * BAR_ROW, (y) => this.damage(bars, y)],
      [HEIGHTS.scrap, (y) => this.scrap(result.scrap, save.scrap, y)],
      ...(save.cleared < LAST_STAGE ? [[HEIGHTS.next, (y: number) => this.nextUnlock(save, y)] as const] : []),
      ...(result.stage === LAST_STAGE && result.won ? [[HEIGHTS.next, (y: number) => this.farewell(y)] as const] : []),
      [HEIGHTS.main, (y) => this.mainButton(info, actions, y)],
      [HEIGHTS.links, (y) => this.links(info, actions, y)],
    ];
    const room = height - safe.top - safe.bottom - 32;
    const used = sections.reduce((sum, [h]) => sum + h, 0);
    const gap = Phaser.Math.Clamp((room - used) / (sections.length - 1), 6, MOST_GAP);
    let y = safe.top + 16 + Math.max(0, (room - used - gap * (sections.length - 1)) / 2);
    for (const [h, draw] of sections) {
      draw(y);
      y += h + gap;
    }
    this.box.setAlpha(0);
    scene.tweens.add({ targets: this.box, alpha: 1, duration: 140 });
  }

  private title(info: SummaryInfo, top: number): void {
    const { result } = info;
    const lost = result.reason === 'wrecked' && result.mode !== 'endless';
    const [big, small, good] = headlineOf(info);
    const title = addText(this.scene, 0, top + 44, titleOf(info), 48, { color: lost ? INKS.bad : INKS.teal });
    const headline = addText(this.scene, 0, top + 124, big, result.stage === null ? 100 : 68, { fit: WIDTH - 20 });
    const line = addText(this.scene, 0, top + 200, small, 31, { color: good ? INKS.gain : INKS.soft, fit: WIDTH - 20 });
    this.box.add([title, headline, line]);
    this.pop(headline, 60);
    if (!good) return;
    this.pop(line, 420);
    playSound('chime', 1, 420);
  }

  /** A lost stage: how much road, or how much of the boss, was left. */
  private closeness({ result, mode }: SummaryInfo, top: number): void {
    const { bossLeft, reached } = result;
    const boss = mode.meetings.at(-1)!.id;
    const atEnd = result.reached >= 0.8 && bossLeft !== null;
    const words = atEnd ? `So close! ${BOSS_NAMES[boss]} had ${Math.ceil(bossLeft * 100)}% left` : `${Math.floor(reached * 100)}% of the way to beating ${BOSS_NAMES[boss]}`;
    const meter = new Meter(this.scene, -300, top + 74, 600, 28, COLORS.enemyLight).set(0);
    this.box.add([addText(this.scene, 0, top + 28, words, 30, { fit: WIDTH - 20 }), meter, addArt(this.scene, 'ui_elite', 0).setScale(ART_SCALE * 0.8).setPosition(300, top + 72)]);
    this.grow(reached, 520, 120, (share) => meter.set(share));
  }

  private tiles({ result, car }: SummaryInfo, top: number): void {
    const { stats } = result;
    const tiles: readonly (readonly [string, string])[] = [
      ...(result.mode === 'sprint' ? [['Lines', String(result.linesBroken)] as const] : [['Time', clockText(result.timeMs)] as const]),
      [car === 'nomad' ? 'Most cells' : 'Best squad', count(result.squadPeak)],
      ['Raiders', count(stats.kills)],
      ['Vehicles', count(stats.vehiclesDestroyed + stats.bossesBeaten)],
    ];
    const width = (WIDTH - 3 * 10) / 4;
    tiles.forEach(([label, value], i) => {
      const x = LEFT + width / 2 + i * (width + 10);
      this.box.add([
        addPlate(this.scene, 'well', x, top + HEIGHTS.tiles / 2, width, HEIGHTS.tiles),
        addText(this.scene, x, top + 40, value, 40, { fit: width - 20 }),
        addText(this.scene, x, top + 78, label, 22, { color: INKS.soft }),
      ]);
    });
  }

  private damage(bars: ReturnType<typeof damageBars>, top: number): void {
    const height = HEIGHTS.damage + bars.length * BAR_ROW;
    this.box.add([addPlate(this.scene, 'panel', 0, top + height / 2, WIDTH, height), addText(this.scene, LEFT + 44, top + 36, 'Damage by', 25, { originX: 0, color: INKS.soft })]);
    const most = bars[0]?.share ?? 1;
    bars.forEach(({ name, icon, share, fromPower }, i) => {
      const y = top + 78 + i * BAR_ROW;
      const meter = new Meter(this.scene, -40, y, 250, 24, fromPower ? COLORS.power : COLORS.player).set(0);
      this.box.add([
        addArt(this.scene, icon, 0).setScale(ART_SCALE * 0.56).setPosition(LEFT + 62, y),
        addText(this.scene, LEFT + 94, y, name, 26, { originX: 0, fit: 198 }),
        meter,
        addText(this.scene, -LEFT - 40, y, `${Math.max(1, Math.round(share * 100))}%`, 27, { originX: 1 }),
      ]);
      this.grow(share / most, 460, 160 + i * 70, (value) => meter.set(value));
    });
  }

  private scrap(earned: number, total: number, top: number): void {
    const y = top + HEIGHTS.scrap / 2;
    const icon = addArt(this.scene, 'ui_scrap', 0).setScale(ART_SCALE * 1.1).setPosition(LEFT + 74, y - 2);
    const plus = addText(this.scene, LEFT + 128, y - 3, '+0', 52, { originX: 0, color: INKS.gain });
    const sum = addText(this.scene, -LEFT - 42, y - 3, '', 30, { originX: 1, color: INKS.white });
    this.box.add([addPlate(this.scene, 'panel_teal', 0, y, WIDTH, HEIGHTS.scrap), icon, plus, sum]);
    this.grow(earned, COUNT_MS, 350, (value) => {
      const words = `+${count(value)}`;
      if (words !== plus.text) playSound('scrap', 1 + (0.5 * value) / Math.max(1, earned));
      plus.setText(words);
      sum.setText(`Total ${count(total - earned + Math.round(value))}`);
    }, () => {
      this.pop(plus);
      this.pop(icon);
    });
  }

  private nextUnlock(save: SaveData, top: number): void {
    const { scene } = this;
    const stage = nextStage(save);
    const { unlocks } = getStage(stage);
    const y = top + HEIGHTS.next / 2;
    this.box.add(addPlate(scene, 'panel', 0, y, WIDTH, HEIGHTS.next));
    const step = unlocks.length > 2 ? 60 : 76;
    unlocks.forEach((unlock, i) => {
      const x = LEFT + step - 2 + i * step;
      const icon = iconFor(unlock);
      this.box.add(icon === null && unlock.kind === 'car' ? new CarPicture(scene, x, y - 2, unlock.id, 0.56) : addArt(scene, icon ?? 'ui_star', 0).setScale((ART_SCALE * 0.9 * step) / 76).setPosition(x, y - 2));
    });
    const left = LEFT + (step === 76 ? 62 : 48) + unlocks.length * step;
    const width = -LEFT - 44 - left;
    const { closest } = save.bests;
    const names = unlocks.map((unlock) => wordsFor(unlock).name).join(', ').replace(/, ([^,]*)$/, ' and $1');
    const meter = new Meter(scene, left, y + 34, width, 24, COLORS.player).set(0);
    this.box.add([
      addText(scene, left, y - 36, `Next: beat stage ${stage} for`, 23, { originX: 0, color: INKS.soft, fit: width - 160 }),
      addText(scene, left, y - 4, names, 30, { originX: 0, fit: width }),
      addText(scene, left + width, y - 36, closest > 0 ? `Best try ${Math.floor(closest * 100)}%` : '', 23, { originX: 1, color: INKS.teal }),
      meter,
    ]);
    this.grow(closest, 420, 500, (share) => meter.set(share));
  }

  /** The campaign has an end, and the game says so. */
  private farewell(top: number): void {
    const y = top + HEIGHTS.next / 2;
    this.box.add([
      addPlate(this.scene, 'panel', 0, y, WIDTH, HEIGHTS.next),
      addArt(this.scene, 'mode_endless', 0).setScale(ART_SCALE * 1.15).setPosition(LEFT + 80, y - 2),
      addText(this.scene, LEFT + 140, y - 22, 'You beat all ten stages', 32, { originX: 0, fit: WIDTH - 180 }),
      addText(this.scene, LEFT + 140, y + 20, 'Endless shows how far you can really go', 25, { originX: 0, color: INKS.soft, fit: WIDTH - 180 }),
    ]);
  }

  private mainButton({ result }: SummaryInfo, { again, next }: SummaryActions, top: number): void {
    const label = next !== null ? 'Next stage' : result.won ? 'Play again' : 'Try again';
    this.button(0, top + HEIGHTS.main / 2, { width: WIDTH, height: HEIGHTS.main, kind: 'teal', label, size: 50, icon: next !== null ? 'ui_play' : 'ui_restart', iconScale: 1, onPress: next ?? again });
  }

  private links(info: SummaryInfo, { again, next, garage, upgrades, store }: SummaryActions, top: number): void {
    const links: readonly (readonly [string, MenuFrame, () => void])[] = [
      ...(next === null ? [] : [['Replay', 'ui_restart', again] as const]),
      ['Garage', 'ui_home', garage],
      ['Upgrades', 'ui_wrench', upgrades],
      ...(store === null ? [] : [['Store', 'ui_store', store] as const]),
    ];
    const width = (WIDTH - (links.length - 1) * 12) / links.length;
    links.forEach(([label, icon, onPress], i) => {
      const button = this.button(LEFT + width / 2 + i * (width + 12), top + HEIGHTS.links / 2, { width, height: HEIGHTS.links, label, size: 28, icon, iconScale: 0.64, onPress });
      if (onPress === upgrades && canBuyAny(info.save, info.car)) button.add(addArt(this.scene, 'ui_gain', 0).setScale(ART_SCALE * 0.6).setPosition(width / 2 - 22, -HEIGHTS.links / 2 + 10));
    });
  }

  private button(x: number, y: number, options: ButtonOptions): Button {
    const { onPress } = options;
    const button = new Button(this.scene, x, y, {
      ...options,
      onPress: () => {
        if (this.scene.time.now >= this.deafUntil) onPress();
      },
    });
    this.box.add(button);
    return button;
  }

  private pop(target: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject, delay = 0): void {
    const { scale } = target;
    this.scene.tweens.add({ targets: target, scale: scale * 1.18, delay, duration: 110, yoyo: true, ease: 'Quad.easeOut' });
  }

  private grow(to: number, duration: number, delay: number, show: (value: number) => void, onDone: () => void = () => {}): void {
    show(0);
    this.scene.tweens.addCounter({ from: 0, to, duration, delay, ease: 'Quad.easeOut', onUpdate: (tween) => show(tween.getValue() ?? to), onComplete: () => {
      show(to);
      onDone();
    } });
  }
}
