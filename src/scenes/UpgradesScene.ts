import Phaser from 'phaser';
import { buy, carsToSell, levelOf, refund, refundAll, scrapIn, unlockedIn, upgradesOf, type Upgrade } from '../save/progress';
import { getSave } from '../save/session';
import { getCar, type CarId } from '../sim/content/cars';
import { UPGRADE_LEVELS, carTrackWords, priceOf, sharedTrackWords, type TrackId } from '../sim/content/upgrades';
import { playSound } from '../sound';
import { COLORS, DEPTH } from '../view/art/palette';
import { ART_SCALE } from '../view/art/sheets';
import { addArt, type Sprite } from '../view/art/sprites';
import { LOGICAL_WIDTH, getLayout } from '../view/layout';
import { CarPicture } from '../view/menu/CarPicture';
import { HEADER_HEIGHT, addHeader, type ScrapCounter } from '../view/menu/header';
import { restartWhenStale } from '../view/menu/restart';
import { drawWall } from '../view/menu/wall';
import { Button, addIconButton } from '../view/ui/Button';
import { behindDoors, goTo } from '../view/ui/curtain';
import { Modal } from '../view/ui/Modal';
import { Pips } from '../view/ui/meters';
import { addPlate } from '../view/ui/plates';
import { INKS, addText, count, fitText, type Label } from '../view/ui/text';
import { toast } from '../view/ui/toast';
import { SCENES } from './keys';

const TAB_HEIGHT = 88;
const SHOWCASE_HEIGHT = 182;
/** On tall screens the car gets more room than on short ones, and the rows lie further apart. */
const MOST_SHOWCASE = 290;
const ROW = { width: 692, height: 166, gap: 10, mostGap: 24 } as const;
const REFUND_HEIGHT = 88;
const SELL_ROW = 116;
const WORDS_X = -232;
const WORDS_WIDTH = 306;

const NAMES: Record<TrackId, string> = {
  weapon: 'Weapon',
  armor: 'Armor',
  speed: 'Steering',
  special: 'Special rule',
  start_squad: 'Starting squad',
  squad_cap: 'Squad limit',
  rerolls: 'Rerolls',
  scrap_income: 'Scrap finder',
};

/** One track: what it does now, what the next level brings, and what that costs. */
class UpgradeRow extends Phaser.GameObjects.Container {
  private readonly now: Label;
  private readonly coming: Label;
  private readonly arrow: Sprite;
  private readonly pips: Pips;
  private readonly less: Button;
  private readonly more: Button;

  constructor(
    scene: Phaser.Scene,
    y: number,
    private readonly upgrade: Upgrade,
    onBuy: (upgrade: Upgrade) => void,
    onRefund: (upgrade: Upgrade) => void,
  ) {
    super(scene, LOGICAL_WIDTH / 2, y);
    scene.add.existing(this);
    const { track } = upgrade;
    this.now = addText(scene, WORDS_X, -14, '', 24, { originX: 0, color: INKS.soft });
    this.coming = addText(scene, WORDS_X + 30, 17, '', 24, { originX: 0, color: INKS.gain });
    this.arrow = addArt(scene, 'ui_gain', 0).setScale(ART_SCALE * 0.4).setPosition(WORDS_X + 10, 17);
    this.pips = new Pips(scene, WORDS_X + 19, 53, UPGRADE_LEVELS, COLORS.player, 40, 22);
    this.less = addIconButton(scene, 128, -4, 'ui_minus', () => onRefund(upgrade), { iconScale: 0.66, silent: true });
    this.more = new Button(scene, 258, -4, { width: 154, height: 104, kind: 'teal', label: '0', size: 34, icon: 'ui_scrap', iconScale: 0.56, silent: true, onPress: () => onBuy(upgrade) });
    this.add([
      addPlate(scene, 'panel', 0, 0, ROW.width, ROW.height),
      addArt(scene, `upgrade_${track}`, 0).setScale(ART_SCALE * 1.05).setPosition(-284, -4),
      addText(scene, WORDS_X, -50, NAMES[track], 32, { originX: 0, fit: WORDS_WIDTH }),
      this.now,
      this.coming,
      this.arrow,
      this.pips,
      this.less,
      this.more,
    ]);
  }

  refresh(): void {
    const save = getSave().data;
    const { car, track } = this.upgrade;
    const level = levelOf(save, this.upgrade);
    const words = (at: number): string => (car === null ? sharedTrackWords(track, at) : carTrackWords(track, getCar(car), at));
    const price = priceOf(track, level);
    fitText(this.now.setText(words(level)), WORDS_WIDTH);
    this.arrow.setVisible(price !== null);
    fitText(this.coming.setText(price === null ? '' : words(level + 1)), WORDS_WIDTH - 30);
    this.pips.set(level);
    this.less.setVisible(level > 0);
    this.more.setKind(price !== null && price <= save.scrap ? 'teal' : 'off').setWords(price === null ? 'Max' : count(price));
  }

  celebrate(): void {
    this.scene.tweens.add({ targets: this.pips, scale: 1.16, duration: 80, yoyo: true, ease: 'Quad.easeOut' });
  }
}

interface UpgradesData {
  readonly shared?: boolean;
}

/** Spends scrap on the chosen car, or on what all cars share. Everything can be taken back. */
export class UpgradesScene extends Phaser.Scene {
  private shared = false;
  private rows: UpgradeRow[] = [];
  /** Everything that changes with the tab or the car. */
  private page: Phaser.GameObjects.GameObject[] = [];
  private tabs: readonly Button[] = [];
  private scrap!: ScrapCounter;
  private refundButton!: Button;
  private sellButton!: Button;
  private top = 0;
  private showcase: number = SHOWCASE_HEIGHT;
  private step = 0;

  constructor() {
    super(SCENES.upgrades);
  }

  preload(): void {
    behindDoors(this);
  }

  create(data: UpgradesData): void {
    this.shared = data.shared ?? false;
    this.rows = [];
    this.page = [];
    const { height, safe } = getLayout();
    this.scrap = addHeader(this, 'Upgrades', getSave().data.scrap, () => goTo(this, SCENES.garage));
    const headerEnd = safe.top + HEADER_HEIGHT;
    const content = TAB_HEIGHT + SHOWCASE_HEIGHT + 4 * (ROW.height + ROW.gap) + REFUND_HEIGHT;
    const spare = Math.max(0, height - safe.bottom - headerEnd - content - 24);
    this.showcase = Math.min(MOST_SHOWCASE, SHOWCASE_HEIGHT + spare * 0.45);
    this.step = ROW.height + Math.min(ROW.mostGap, ROW.gap + spare * 0.07);
    this.top = headerEnd + 14 + spare * 0.08;
    drawWall(this, headerEnd, height).setDepth(-1);
    this.tabs = [false, true].map((shared) =>
      new Button(this, LOGICAL_WIDTH / 2 + (shared ? 1 : -1) * 174, this.top + TAB_HEIGHT / 2, { width: 338, height: TAB_HEIGHT, label: shared ? 'Squad' : 'Car', icon: shared ? 'upgrade_start_squad' : 'ui_wrench', iconScale: 0.7, onPress: () => this.open(shared) }),
    );
    const refundY = this.firstRow + 4 * this.step - ROW.height / 2 + spare * 0.08 + REFUND_HEIGHT / 2;
    const bottom = { width: 340, height: REFUND_HEIGHT - 4, label: ' ', size: 26, icon: 'ui_scrap', iconScale: 0.55 } as const;
    this.refundButton = new Button(this, 0, refundY, { ...bottom, silent: true, onPress: () => this.takeBack() });
    this.sellButton = new Button(this, 0, refundY, { ...bottom, onPress: () => this.sellOthers() });
    restartWhenStale(this, () => ({ shared: this.shared }) satisfies UpgradesData);
    this.open(this.shared);
  }

  private get firstRow(): number {
    return this.top + TAB_HEIGHT + this.showcase + ROW.height / 2;
  }

  private open(shared: boolean): void {
    this.shared = shared;
    this.tabs.forEach((tab, i) => tab.setKind((i === 1) === shared ? 'teal' : 'slate'));
    for (const part of this.page) part.destroy();
    this.page = [];
    const { car } = getSave().data;
    const showcaseY = this.top + TAB_HEIGHT + this.showcase / 2;
    if (shared) this.showSquad(showcaseY);
    else this.showCar(showcaseY, car);
    this.rows = upgradesOf(shared ? null : car).map(
      (upgrade, i) => new UpgradeRow(this, this.firstRow + i * this.step, upgrade, (u) => this.buy(u), (u) => this.refund(u)),
    );
    this.page.push(...this.rows);
    this.refresh();
  }

  private showCar(y: number, car: CarId): void {
    const { displayName, weaponName } = getCar(car);
    const { cars } = unlockedIn(getSave().data);
    this.page.push(
      new CarPicture(this, LOGICAL_WIDTH / 2 - 130, y, car, (0.94 * this.showcase) / SHOWCASE_HEIGHT).setAngle(8),
      addText(this, LOGICAL_WIDTH / 2 - 30, y - 24, displayName, 44, { originX: 0, fit: 250 }),
      addText(this, LOGICAL_WIDTH / 2 - 30, y + 24, weaponName, 28, { originX: 0, color: INKS.teal, fit: 250 }),
    );
    if (cars.length < 2) return;
    const browse = (by: number): void => {
      const next = cars[(cars.indexOf(car) + by + cars.length) % cars.length]!;
      getSave().update((save) => ({ ...save, car: next }));
      this.open(false);
    };
    this.page.push(addIconButton(this, 64, y, 'ui_back', () => browse(-1)), addIconButton(this, LOGICAL_WIDTH - 64, y, 'ui_back', () => browse(1), { flipIcon: true }));
  }

  private showSquad(y: number): void {
    const runners = ['soldier0', 'soldier2', 'soldier1', 'soldier3', 'soldier2'] as const;
    runners.forEach((frame, i) => this.page.push(addArt(this, frame, 0).setScale(ART_SCALE * 1.9).setPosition(94 + (i % 3) * 62 + (i > 2 ? 31 : 0), y + (i > 2 ? 34 : -28))));
    this.page.push(
      addText(this, 330, y - 24, 'Your squad', 44, { originX: 0 }),
      addText(this, 330, y + 24, 'Counts for every car', 28, { originX: 0, color: INKS.teal }),
    );
  }

  private buy(upgrade: Upgrade): void {
    getSave().refresh();
    const before = getSave().data;
    const after = getSave().update((save) => buy(save, upgrade));
    if (after === before) {
      const price = priceOf(upgrade.track, levelOf(before, upgrade));
      toast(this, price === null ? 'Fully upgraded' : `${count(price - before.scrap)} more scrap needed`, price === null ? 'ui_check' : 'ui_scrap');
      return;
    }
    playSound('purchase');
    this.rows[upgradesOf(upgrade.car).findIndex(({ track }) => track === upgrade.track)]?.celebrate();
    this.refresh();
  }

  private refund(upgrade: Upgrade): void {
    playSound('purchase', 0.75);
    getSave().update((save) => refund(save, upgrade));
    this.refresh();
  }

  private takeBack(): void {
    playSound('purchase', 0.75);
    getSave().update((save) => refundAll(save, this.shared ? null : save.car));
    this.refresh();
  }

  /** Every other car that has something to sell. Parts fetch their full price, so nothing asks twice. */
  private sellOthers(): void {
    const save = getSave().data;
    const cars = carsToSell(save, this.shared ? null : save.car);
    const modal = new Modal(this, { title: 'Sell parts', height: 190 + cars.length * SELL_ROW });
    modal.body.add(addText(this, 0, 118, 'You get back all the scrap you paid', 26, { color: INKS.soft }));
    cars.forEach((car, i) => {
      const y = 208 + i * SELL_ROW;
      const { displayName } = getCar(car);
      const sell = (): void => {
        const before = getSave().data.scrap;
        const { scrap } = getSave().update((latest) => refundAll(latest, car));
        playSound('purchase', 0.75);
        modal.close();
        this.refresh();
        toast(this, `${count(scrap - before)} scrap from the ${displayName}`, 'ui_scrap');
      };
      modal.body.add([
        new CarPicture(this, -236, y, car, 0.62).setAngle(90),
        addText(this, -160, y, displayName, 32, { originX: 0, fit: 210 }),
        new Button(this, 176, y, { width: 220, height: 100, kind: 'teal', label: `+${count(scrapIn(save, car))}`, size: 34, icon: 'ui_scrap', iconScale: 0.56, silent: true, onPress: sell }),
      ]);
    });
  }

  private refresh(): void {
    const save = getSave().data;
    this.scrap.set(save.scrap);
    for (const row of this.rows) row.refresh();
    const car = this.shared ? null : save.car;
    const own = upgradesOf(car).some((upgrade) => levelOf(save, upgrade) > 0);
    const others = carsToSell(save, car).length > 0;
    // Side by side, or in the middle when there is only one.
    const aside = own && others ? 174 : 0;
    const middle = LOGICAL_WIDTH / 2;
    this.refundButton.setVisible(own).setDepth(DEPTH.road).setX(middle - aside).setWords(this.shared ? 'Sell squad upgrades' : 'Sell these parts');
    this.sellButton.setVisible(others).setDepth(DEPTH.road).setX(middle + aside).setWords(this.shared ? 'Sell car parts' : "Sell other cars' parts");
  }
}
