import Phaser from 'phaser';
import type { CarDefinition } from '../../sim/content/cars';
import { POWERS, type PowerId } from '../../sim/content/powers';
import { SUPPLY_PRICES, hasSupply, priceOfSupplies, supplyWords, type Supplies, type SupplyId } from '../../sim/content/supplies';
import { ART_SCALE, type MenuFrame } from '../art/sheets';
import { addArt } from '../art/sprites';
import { LOGICAL_WIDTH } from '../layout';
import { addPlate } from '../ui/plates';
import { onTap, squash } from '../ui/press';
import { INKS, addText, count } from '../ui/text';

export const SUPPLY_ROW = { width: 692, height: 132 } as const;
const LEFT = -SUPPLY_ROW.width / 2;
const WORDS_X = LEFT + 116;
const PRICE = { x: -LEFT - 96, width: 148, height: 96 } as const;
const WORDS_END = PRICE.x - PRICE.width / 2 - 16;
const PICKED = 62;

/** Where an upgrade does the same, the store shows the same picture. */
export const SUPPLY_ICONS: Readonly<Record<SupplyId, MenuFrame>> = {
  start_power: 'supply_start_power',
  order: 'supply_order',
  leave_out: 'supply_leave_out',
  rerolls: 'upgrade_rerolls',
  soldiers: 'upgrade_start_squad',
  plates: 'upgrade_armor',
};

/** The powers picked for this item. */
export function pickedFor(supplies: Supplies, id: SupplyId): readonly PowerId[] {
  const choice = supplies[id];
  return typeof choice === 'string' ? [choice] : Array.isArray(choice) ? choice : [];
}

/** How much scrap is missing for this on top of the rest of the basket; 0 when it can be had. */
export const missingFor = (supplies: Supplies, id: SupplyId, scrap: number): number =>
  hasSupply(supplies, id) ? 0 : Math.max(0, priceOfSupplies(supplies) + SUPPLY_PRICES[id] - scrap);

/** One thing on sale. All of it is one button. */
export class SupplyRow extends Phaser.GameObjects.Container {
  constructor(
    scene: Phaser.Scene,
    y: number,
    readonly supply: SupplyId,
    private readonly car: CarDefinition,
    onPress: () => void,
  ) {
    super(scene, LOGICAL_WIDTH / 2, y);
    scene.add.existing(this);
    this.setSize(SUPPLY_ROW.width, SUPPLY_ROW.height).setInteractive({ useHandCursor: true });
    squash(this);
    onTap(this, onPress, true);
  }

  show(basket: Supplies, scrap: number): void {
    const { scene, supply } = this;
    const { width, height } = SUPPLY_ROW;
    const has = hasSupply(basket, supply);
    const missing = missingFor(basket, supply, scrap);
    const off = missing > 0;
    const picked = pickedFor(basket, supply);
    const [name, line] = supplyWords(supply, this.car);
    const wordsWidth = WORDS_END - WORDS_X - picked.length * PICKED;
    const words = picked.length === 0 ? line : picked.length === 1 ? POWERS[picked[0]!].displayName : `${picked.length} powers`;

    this.removeAll(true);
    this.add([
      addPlate(scene, has ? 'panel_teal' : 'panel', 0, 0, width, height),
      addArt(scene, SUPPLY_ICONS[supply], 0).setScale(ART_SCALE * 1.05).setPosition(LEFT + 66, -2).setAlpha(off ? 0.4 : 1),
      addText(scene, WORDS_X, -20, name, 34, { originX: 0, fit: wordsWidth, color: off ? INKS.soft : INKS.white }),
      addText(scene, WORDS_X, 21, words, 25, { originX: 0, fit: wordsWidth, color: picked.length > 0 ? INKS.power : INKS.soft }),
      ...picked.map((id, i) => addArt(scene, `power_${id}`, 0).setScale(ART_SCALE * 0.76).setPosition(WORDS_END - PICKED / 2 - i * PICKED, 0)),
      addPlate(scene, 'well', PRICE.x, 0, PRICE.width, PRICE.height),
    ]);
    const price = count(SUPPLY_PRICES[supply]);
    const top = off ? -18 : 0;
    this.add([
      addArt(scene, has ? 'ui_check' : 'ui_scrap', 0).setScale(ART_SCALE * 0.6).setPosition(PRICE.x - 38, top).setAlpha(off ? 0.4 : 1),
      addText(scene, PRICE.x + 22, top, price, 36, { color: has ? INKS.teal : off ? INKS.soft : INKS.white }),
    ]);
    if (off) this.add(addText(scene, PRICE.x, 22, `${count(missing)} short`, 24, { color: INKS.bad, fit: PRICE.width - 20 }));
  }
}
