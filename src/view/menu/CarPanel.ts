import Phaser from 'phaser';
import { getCar, type CarId } from '../../sim/content/cars';
import type { CarTrack, Levels } from '../../sim/content/upgrades';
import { ART_SCALE, type MenuFrame } from '../art/sheets';
import { addArt } from '../art/sprites';
import { Meter } from '../ui/meters';
import { Modal } from '../ui/Modal';
import { addPlate } from '../ui/plates';
import { onTap, squash } from '../ui/press';
import { INKS, addText, fitText, type Label } from '../ui/text';
import { carBars, carFacts, type CarBar } from './carNumbers';

export const CAR_PANEL = { width: 684, height: 214 } as const;

const ICONS: Record<CarBar['id'], MenuFrame> = { damage: 'stat_damage', armor: 'upgrade_armor', speed: 'upgrade_speed' };
const LEFT = -CAR_PANEL.width / 2 + 46;
const WORDS_WIDTH = 318;
const BAR_X = 78;
const BAR_LENGTH = 224;

/** Name, weapon, rule and three bars of one car. A tap brings the exact numbers. */
export class CarPanel extends Phaser.GameObjects.Container {
  private readonly title: Label;
  private readonly weapon: Label;
  private readonly motto: Label;
  private readonly meters: readonly Meter[];
  private shown: { readonly id: CarId; readonly levels: Levels<CarTrack> } | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    scene.add.existing(this);
    const { width, height } = CAR_PANEL;
    this.title = addText(scene, LEFT, -58, '', 46, { originX: 0 });
    this.weapon = addText(scene, LEFT, -10, '', 28, { originX: 0, color: INKS.teal });
    this.motto = addText(scene, LEFT, 24, '', 25, { originX: 0, originY: 0, color: INKS.white, wrap: WORDS_WIDTH });
    this.meters = (Object.keys(ICONS) as CarBar['id'][]).map((_, i) => new Meter(scene, BAR_X, -56 + i * 52, BAR_LENGTH, 26));
    const icons = Object.values(ICONS).map((icon, i) => addArt(scene, icon, 0).setScale(ART_SCALE * 0.62).setPosition(BAR_X - 32, -56 + i * 52));
    this.add([addPlate(scene, 'panel', 0, 0, width, height), this.title, this.weapon, this.motto, ...this.meters, ...icons]);
    this.setSize(width, height).setInteractive({ useHandCursor: true });
    squash(this);
    onTap(this, () => this.showFacts());
  }

  show(id: CarId, levels: Levels<CarTrack>): void {
    const { displayName, weaponName, motto } = getCar(id);
    this.shown = { id, levels };
    fitText(this.title.setText(displayName), WORDS_WIDTH);
    fitText(this.weapon.setText(weaponName), WORDS_WIDTH);
    this.motto.setText(motto);
    carBars(id, levels).forEach(({ base, now }, i) => this.meters[i]!.set(base, now));
  }

  private showFacts(): void {
    if (this.shown === null) return;
    const { id, levels } = this.shown;
    const facts = carFacts(id, levels);
    const { displayName } = getCar(id);
    const modal = new Modal(this.scene, { title: displayName, height: 170 + facts.length * 62 });
    facts.forEach(([label, value], i) => {
      const y = 140 + i * 62;
      const words = label === 'Special';
      if (i % 2 === 0) modal.body.add(this.scene.add.rectangle(0, y, 580, 58, 0xffffff, 0.05));
      modal.body.add(addText(this.scene, -275, y, label, 27, { originX: 0, color: INKS.soft, fit: words ? 120 : 410 }));
      modal.body.add(addText(this.scene, 275, y, value, words ? 26 : 32, { originX: 1, fit: words ? 420 : 200 }));
    });
  }
}
