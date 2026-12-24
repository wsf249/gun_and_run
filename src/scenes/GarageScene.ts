import Phaser from 'phaser';
import { getSave } from '../save/session';
import { canBuyAny, carLevels, nextStage, sellsFor, stageThatOpens, unlockedIn } from '../save/progress';
import { ALL_CAR_IDS, type CarId } from '../sim/content/cars';
import { getStage } from '../sim/modes/campaign';
import type { ModeId } from '../sim/modes/types';
import { DEPTH } from '../view/art/palette';
import { ART_SCALE, loadLook, type MenuFrame } from '../view/art/sheets';
import { addArt, type Sprite } from '../view/art/sprites';
import { LOGICAL_WIDTH, getLayout } from '../view/layout';
import { CAR_PANEL, CarPanel } from '../view/menu/CarPanel';
import { CarStage } from '../view/menu/CarStage';
import { ScrapCounter } from '../view/menu/header';
import { restartWhenStale } from '../view/menu/restart';
import { openSettings } from '../view/menu/SettingsPanel';
import { panelsOpen } from '../view/ui/back';
import { Button, addIconButton } from '../view/ui/Button';
import { behindDoors, goTo } from '../view/ui/curtain';
import { Modal } from '../view/ui/Modal';
import { INKS, addText, count } from '../view/ui/text';
import { toast } from '../view/ui/toast';
import { SCENES } from './keys';
import type { RunSetup } from './RunScene';

const MODES: readonly { readonly id: ModeId; readonly name: string; readonly icon: MenuFrame }[] = [
  { id: 'campaign', name: 'Campaign', icon: 'mode_campaign' },
  { id: 'endless', name: 'Endless', icon: 'mode_endless' },
  { id: 'sprint', name: 'Sprint', icon: 'mode_sprint' },
];
const GAP = 14;
const TAB = { width: 219, height: 88 } as const;
const DRIVE = { width: 684, height: 138 } as const;
const LINKS = { span: 684, height: 92 } as const;
/** Between the buttons at the top, or larger and below them where there is room. */
const LOGO = { height: 208, top: 14, tallHeight: 296, tallTop: 96 } as const;
const TALL = 1450;
/** The squad on show grows with the player's progress. */
const squadOnShow = (cleared: number): number => 8 + cleared * 2;

/** Home: choose a car and a mode, and drive. */
export class GarageScene extends Phaser.Scene {
  private stage!: CarStage;
  private panel!: CarPanel;
  private drive!: Button;
  private tabs: readonly Button[] = [];
  private locks: readonly Sprite[] = [];
  private upgradeHint!: Sprite;
  /** Null until the campaign has opened it. */
  private store: Button | null = null;
  /** The car on show, which may still be locked. */
  private car: CarId = 'rustbucket';

  constructor() {
    super(SCENES.garage);
  }

  preload(): void {
    behindDoors(this);
    loadLook(this, getStage(nextStage(getSave().data)).look);
  }

  create(data: { readonly car?: CarId }): void {
    const save = getSave().data;
    const { height, safe } = getLayout();
    this.car = data.car ?? save.car;

    const linksY = height - safe.bottom - 20 - LINKS.height / 2;
    const driveY = linksY - (LINKS.height + DRIVE.height) / 2 - GAP;
    const tabsY = driveY - (DRIVE.height + TAB.height) / 2 - GAP;
    const panelY = tabsY - (TAB.height + CAR_PANEL.height) / 2 - GAP;
    const tall = height - safe.top - safe.bottom >= TALL;
    const logoHeight = tall ? LOGO.tallHeight : LOGO.height;
    const logoTop = safe.top + (tall ? LOGO.tallTop : LOGO.top);
    const zoneTop = logoTop + logoHeight;
    const zoneBottom = panelY - CAR_PANEL.height / 2;
    const carY = Math.round((zoneTop + zoneBottom) / 2 + 8);

    this.stage = new CarStage(this, { look: getStage(nextStage(save)).look, y: carY, soldiers: squadOnShow(save.cleared) });
    this.stage.swipeable(zoneTop, zoneBottom, (direction) => this.browse(direction));
    addArt(this, 'logo', DEPTH.hud).setPosition(LOGICAL_WIDTH / 2 + 4, logoTop + logoHeight / 2).setScale((logoHeight / 416) * ART_SCALE);
    new ScrapCounter(this, 18, safe.top + 62, save.scrap);
    addIconButton(this, LOGICAL_WIDTH - 62, safe.top + 62, 'ui_settings', () => this.settings()).setDepth(DEPTH.hud);

    this.panel = new CarPanel(this, LOGICAL_WIDTH / 2, panelY).setDepth(DEPTH.hud);
    const arrow = (x: number, direction: -1 | 1): void => {
      addIconButton(this, x, carY, 'ui_back', () => this.browse(direction), { flipIcon: direction > 0 }).setDepth(DEPTH.hud);
    };
    arrow(64, -1);
    arrow(LOGICAL_WIDTH - 64, 1);

    this.tabs = MODES.map(({ id, name, icon }, i) =>
      new Button(this, LOGICAL_WIDTH / 2 + (i - 1) * (TAB.width + GAP - 0.5), tabsY, { ...TAB, label: name, icon, iconScale: 0.66, size: 27, onPress: () => this.chooseMode(id) }).setDepth(DEPTH.hud),
    );
    this.locks = this.tabs.map((tab) => {
      const lock = addArt(this, 'ui_lock', 0).setScale(ART_SCALE * 0.56).setPosition(TAB.width / 2 - 20, -TAB.height / 2 + 14);
      tab.add(lock);
      return lock;
    });
    this.drive = new Button(this, LOGICAL_WIDTH / 2, driveY, { ...DRIVE, kind: 'teal', label: 'Drive', size: 58, sub: ' ', icon: 'ui_play', iconScale: 1.05, onPress: () => this.start() }).setDepth(DEPTH.hud);
    const links = unlockedIn(save).store ? 3 : 2;
    const width = (LINKS.span - (links - 1) * GAP) / links;
    const link = (place: number, label: string, icon: MenuFrame, onPress: () => void): Button =>
      new Button(this, (LOGICAL_WIDTH - LINKS.span + width) / 2 + place * (width + GAP), linksY, { width, height: LINKS.height, label, icon, ...(links > 2 ? { size: 28, iconScale: 0.7 } : {}), onPress }).setDepth(DEPTH.hud);
    link(0, 'Stages', 'ui_map', () => goTo(this, SCENES.map));
    const upgrades = link(1, 'Upgrades', 'ui_wrench', () => goTo(this, SCENES.upgrades));
    this.store = links > 2 ? link(2, 'Store', 'ui_store', () => this.shop()) : null;
    this.upgradeHint = addArt(this, 'ui_gain', 0).setScale(ART_SCALE * 0.6).setPosition(width / 2 - 26, -LINKS.height / 2 + 12);
    upgrades.add(this.upgradeHint);
    this.tweens.add({ targets: this.upgradeHint, y: '-=7', duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const key = (name: string, action: () => void): void => {
      this.input.keyboard?.on(`keydown-${name}`, () => {
        if (panelsOpen(this) === 0) action();
      });
    };
    key('LEFT', () => this.browse(-1));
    key('RIGHT', () => this.browse(1));
    key('ENTER', () => this.start());

    restartWhenStale(this, () => ({ car: this.car }));
    this.showCar(0);
    this.showMode();
    if (save.giftToExplain > 0) this.explainGift(save.giftToExplain);
  }

  update(_now: number, delta: number): void {
    this.stage.update(delta);
  }

  private get isOpen(): boolean {
    return unlockedIn(getSave().data).cars.includes(this.car);
  }

  private browse(direction: -1 | 1): void {
    const at = ALL_CAR_IDS.indexOf(this.car);
    this.car = ALL_CAR_IDS[(at + direction + ALL_CAR_IDS.length) % ALL_CAR_IDS.length]!;
    if (this.isOpen) getSave().update((save) => ({ ...save, car: this.car }));
    this.showCar(direction);
    this.showMode();
  }

  private showCar(from: -1 | 0 | 1): void {
    const save = getSave().data;
    this.stage.show(this.car, !this.isOpen, from);
    this.panel.show(this.car, carLevels(save, this.car));
    this.upgradeHint.setVisible(canBuyAny(save, save.car));
  }

  private chooseMode(mode: ModeId): void {
    if (!unlockedIn(getSave().data).modes.includes(mode)) {
      toast(this, `Beat stage ${stageThatOpens('mode', mode)} to open ${MODES.find(({ id }) => id === mode)!.name}`, 'ui_lock');
      return;
    }
    getSave().update((save) => (save.mode === mode ? save : { ...save, mode }));
    this.showMode();
  }

  private showMode(): void {
    const save = getSave().data;
    const { modes } = unlockedIn(save);
    MODES.forEach(({ id }, i) => {
      const open = modes.includes(id);
      this.tabs[i]!.setKind(id === save.mode ? 'teal' : open ? 'slate' : 'off');
      this.locks[i]!.setVisible(!open);
    });
    this.store?.setKind(this.isOpen && sellsFor(save, save.mode) ? 'slate' : 'off');
    if (this.isOpen) this.drive.setKind('teal').setIconFrame('ui_play').setWords('Drive', this.goal());
    else this.drive.setKind('off').setIconFrame('ui_lock').setWords('Locked', `Beat stage ${stageThatOpens('car', this.car)} to win this car`);
  }

  /** What the big button leads to. */
  private goal(): string {
    const save = getSave().data;
    const { sprint, endless } = save.bests;
    if (save.mode === 'endless') return endless > 0 ? `Best: ${count(endless)} m` : 'How far can you get?';
    if (save.mode === 'sprint') return sprint > 0 ? `Best: ${count(sprint)} points` : 'One minute, one score';
    const stage = nextStage(save);
    return `Stage ${stage}: ${getStage(stage).name}`;
  }

  private start(): void {
    this.leaveFor(SCENES.run);
  }

  private shop(): void {
    if (getSave().data.mode === 'sprint') toast(this, 'A sprint is all skill: nothing to buy', 'ui_store');
    else this.leaveFor(SCENES.store);
  }

  /** With the run that is set up here. */
  private leaveFor(key: string): void {
    const { mode } = getSave().data;
    if (!this.isOpen) {
      toast(this, `Beat stage ${stageThatOpens('car', this.car)} to win this car`, 'ui_lock');
      return;
    }
    const setup: RunSetup = mode === 'campaign' ? { mode, stage: nextStage(getSave().data), car: this.car } : { mode, car: this.car };
    goTo(this, key, setup);
  }

  private settings(): void {
    openSettings(this, {
      onReset: () => {
        getSave().reset();
        goTo(this, SCENES.garage, { car: getSave().data.car });
      },
    });
  }

  private explainGift(scrap: number): void {
    const modal = new Modal(this, { title: 'Welcome back!', height: 560, closable: false });
    modal.body.add(addText(this, 0, 180, 'The whole game has been rebuilt, so everyone starts fresh. Your old upgrades were melted down into this:', 29, { wrap: 540 }));
    modal.body.add(addArt(this, 'ui_scrap', 0).setScale(ART_SCALE * 1.5).setPosition(-90, 330));
    modal.body.add(addText(this, -30, 328, `+${scrap}`, 64, { originX: 0, color: INKS.gain }));
    modal.body.add(
      new Button(this, 0, 465, {
        width: 400,
        height: 112,
        kind: 'teal',
        label: 'Thanks!',
        size: 40,
        onPress: () => {
          getSave().update((save) => ({ ...save, giftToExplain: 0 }));
          modal.close();
        },
      }),
    );
  }
}
