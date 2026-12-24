import Phaser from 'phaser';
import { powersIn, suppliesFor } from '../save/progress';
import { getSave } from '../save/session';
import { getCar, type CarId } from '../sim/content/cars';
import type { PowerId } from '../sim/content/powers';
import { ALL_SUPPLIES, NO_SUPPLIES, SUPPLY, hasSupply, priceOfSupplies, supplyWords, withinBudget, withoutSupply, type Supplies, type SupplyId } from '../sim/content/supplies';
import { getStage } from '../sim/modes/campaign';
import { playSound } from '../sound';
import { LOGICAL_WIDTH, getLayout } from '../view/layout';
import { CarPicture } from '../view/menu/CarPicture';
import { PowerPicker } from '../view/menu/PowerPicker';
import { SUPPLY_ROW, SupplyRow, missingFor, pickedFor } from '../view/menu/SupplyRow';
import { HEADER_HEIGHT, addHeader } from '../view/menu/header';
import { restartWhenStale } from '../view/menu/restart';
import { drawWall } from '../view/menu/wall';
import { panelsOpen } from '../view/ui/back';
import { Button } from '../view/ui/Button';
import { behindDoors, goTo } from '../view/ui/curtain';
import { addPlate } from '../view/ui/plates';
import { INKS, addText, count } from '../view/ui/text';
import { toast } from '../view/ui/toast';
import { SCENES } from './keys';
import type { RunSetup } from './RunScene';

const RUN_PANEL = 124;
const DRIVE = { width: 692, height: 132 } as const;
const LEAST_GAP = 8;
const MOST_GAP = 26;

/** What the player last had in the basket, for as long as the page is open: buying it again is two taps. */
let lastBasket = NO_SUPPLIES;

/** Sells help for one run. Nothing is paid here: the run takes the scrap when it starts. */
export class StoreScene extends Phaser.Scene {
  private setup!: RunSetup;
  private car!: CarId;
  private basket: Supplies = NO_SUPPLIES;
  private rows: readonly SupplyRow[] = [];
  private drive!: Button;

  constructor() {
    super(SCENES.store);
  }

  preload(): void {
    behindDoors(this);
  }

  create(setup: RunSetup): void {
    const save = getSave().data;
    this.setup = setup;
    this.car = setup.car ?? save.car;
    this.basket = withinBudget(suppliesFor(save, this.car, lastBasket), save.scrap);

    const { height, safe } = getLayout();
    const top = safe.top + HEADER_HEIGHT;
    const bottom = height - safe.bottom - 16;
    const content = RUN_PANEL + ALL_SUPPLIES.length * SUPPLY_ROW.height + DRIVE.height;
    const gap = Phaser.Math.Clamp((bottom - top - 14 - content) / (ALL_SUPPLIES.length + 1), LEAST_GAP, MOST_GAP);
    const spare = Math.max(0, bottom - top - 14 - content - gap * (ALL_SUPPLIES.length + 1));
    addHeader(this, 'Store', save.scrap, () => goTo(this, SCENES.garage));
    drawWall(this, top, height).setDepth(-1);
    const start = top + 14 + spare / 2;
    this.showRun(start + RUN_PANEL / 2);
    const firstRow = start + RUN_PANEL + gap + SUPPLY_ROW.height / 2;
    this.rows = ALL_SUPPLIES.map((id, i) => new SupplyRow(this, firstRow + i * (SUPPLY_ROW.height + gap), id, getCar(this.car), () => this.press(id)));
    this.drive = new Button(this, LOGICAL_WIDTH / 2, bottom - DRIVE.height / 2, { ...DRIVE, kind: 'teal', label: 'Drive', size: 50, icon: 'ui_play', iconScale: 1, onPress: () => this.start() });
    this.input.keyboard?.on('keydown-ENTER', () => {
      if (panelsOpen(this) === 1) this.start();
    });
    restartWhenStale(this, () => this.setup);
    this.refresh();
  }

  /** Which run all this is for. */
  private showRun(y: number): void {
    const { mode, stage } = this.setup;
    const { displayName } = getCar(this.car);
    const left = LOGICAL_WIDTH / 2 - SUPPLY_ROW.width / 2;
    addPlate(this, 'well', LOGICAL_WIDTH / 2, y, SUPPLY_ROW.width, RUN_PANEL);
    new CarPicture(this, left + 92, y, this.car, 0.74).setAngle(90);
    addText(this, left + 184, y - 22, mode === 'campaign' ? `Stage ${stage}: ${getStage(stage ?? 1).name}` : 'Endless', 36, { originX: 0, fit: 480 });
    addText(this, left + 184, y + 22, `For one run in the ${displayName}`, 26, { originX: 0, color: INKS.teal, fit: 480 });
  }

  private press(id: SupplyId): void {
    const missing = missingFor(this.basket, id, getSave().data.scrap);
    if (missing > 0) toast(this, `${count(missing)} more scrap needed`, 'ui_scrap');
    else if (id === 'start_power' || id === 'order' || id === 'leave_out') this.pick(id);
    else this.change(hasSupply(this.basket, id) ? withoutSupply(this.basket, id) : { ...this.basket, [id]: true });
  }

  private pick(id: 'start_power' | 'order' | 'leave_out'): void {
    const { start_power, order, leave_out } = this.basket;
    playSound('tap');
    const many = id === 'leave_out';
    const taken = many
      ? new Map<PowerId, string>([...(order === null ? [] : [[order, 'You have ordered this one'] as const]), ...(start_power === null ? [] : [[start_power, 'You start with this one'] as const])])
      : new Map(leave_out.map((power) => [power, 'You left this one out']));
    new PowerPicker(this, {
      title: supplyWords(id, getCar(this.car))[0],
      powers: powersIn(getSave().data, this.car),
      picked: pickedFor(this.basket, id),
      most: many ? SUPPLY.leaveOut : 1,
      taken,
      confirm: (picked) => (many ? `Leave out ${picked}` : 'Take it'),
      onDone: (picked) => this.change(picked.length === 0 ? withoutSupply(this.basket, id) : { ...this.basket, [id]: many ? picked : picked[0]! }),
    });
  }

  private change(basket: Supplies): void {
    const more = priceOfSupplies(basket) >= priceOfSupplies(this.basket);
    if (more) playSound('pick');
    else playSound('tap', 0.85);
    this.basket = basket;
    lastBasket = basket;
    this.refresh();
  }

  private refresh(): void {
    const { scrap } = getSave().data;
    const price = priceOfSupplies(this.basket);
    for (const row of this.rows) row.show(this.basket, scrap);
    this.drive.setWords(price === 0 ? 'Drive' : `Drive, ${count(price)} scrap`);
  }

  private start(): void {
    goTo(this, SCENES.run, { ...this.setup, car: this.car, supplies: this.basket } satisfies RunSetup);
  }
}
