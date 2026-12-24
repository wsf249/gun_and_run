import Phaser from 'phaser';
import { MAX_POWER_LEVEL, POWERS, type PowerId } from '../../sim/content/powers';
import { playSound } from '../../sound';
import { ART_SCALE } from '../art/sheets';
import { addArt } from '../art/sprites';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { addPlate } from '../ui/plates';
import { onTap, squash } from '../ui/press';
import { INKS, addText } from '../ui/text';
import { toast } from '../ui/toast';

const WIDTH = 708;
const COLUMNS = 4;
const CELL = { width: 158, height: 122, gap: 8 } as const;
const GRID_TOP = 104;
const DETAIL = { width: 656, height: 132 } as const;
const BUTTON_HEIGHT = 104;

export interface PickerOptions {
  readonly title: string;
  readonly powers: readonly PowerId[];
  /** Already in the basket. */
  readonly picked: readonly PowerId[];
  /** One, or up to a few that are then crossed out. */
  readonly most: number;
  /** Why some can't be picked, in a few words. */
  readonly taken: ReadonlyMap<PowerId, string>;
  readonly confirm: (picked: number) => string;
  /** An empty list takes the item out of the basket. */
  readonly onDone: (picked: readonly PowerId[]) => void;
}

/** Every power that can be had, what the last one tapped does, and a button to agree. */
export class PowerPicker {
  private readonly modal: Modal;
  private readonly cells: ReadonlyMap<PowerId, Phaser.GameObjects.Container>;
  private readonly detail: Phaser.GameObjects.Container;
  private readonly yes: Button;
  private picked: readonly PowerId[];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: PickerOptions,
  ) {
    const { title, powers, picked, onDone } = options;
    this.picked = picked;
    const rows = Math.ceil(powers.length / COLUMNS);
    const detailY = GRID_TOP + rows * (CELL.height + CELL.gap) + DETAIL.height / 2 + 4;
    const buttonY = detailY + DETAIL.height / 2 + 14 + BUTTON_HEIGHT / 2;
    this.modal = new Modal(scene, { title, width: WIDTH, height: buttonY + BUTTON_HEIGHT / 2 + 26 });
    const { body } = this.modal;
    this.cells = new Map(powers.map((id, i) => [id, this.addCell(id, i)]));
    this.detail = scene.add.container(0, detailY);
    body.add(this.detail);

    const finish = (choice: readonly PowerId[]): void => {
      this.modal.close();
      onDone(choice);
    };
    const both = picked.length > 0;
    const width = both ? 322 : DETAIL.width;
    this.yes = new Button(scene, both ? 167 : 0, buttonY, { width, height: BUTTON_HEIGHT, kind: 'teal', label: ' ', size: 38, silent: true, onPress: () => {
      if (this.picked.length > 0) finish(this.picked);
      else toast(scene, 'Pick a power first');
    } });
    body.add(this.yes);
    if (both) body.add(new Button(scene, -167, buttonY, { width, height: BUTTON_HEIGHT, label: 'Remove', size: 32, icon: 'ui_close', iconScale: 0.6, silent: true, onPress: () => finish([]) }));
    for (const id of powers) this.drawCell(id);
    this.describe(picked[0] ?? null);
  }

  private addCell(id: PowerId, index: number): Phaser.GameObjects.Container {
    const { width, height, gap } = CELL;
    const x = ((index % COLUMNS) - (COLUMNS - 1) / 2) * (width + gap);
    const y = GRID_TOP + (Math.floor(index / COLUMNS) + 0.5) * (height + gap);
    const cell = this.scene.add.container(x, y).setSize(width, height).setInteractive({ useHandCursor: true });
    squash(cell);
    onTap(cell, () => this.tap(id), true);
    this.modal.body.add(cell);
    return cell;
  }

  private tap(id: PowerId): void {
    const { most, taken } = this.options;
    const why = taken.get(id);
    this.describe(id);
    if (why !== undefined) return toast(this.scene, why);
    const before = this.picked;
    if (most === 1) this.picked = [id];
    else if (before.includes(id)) this.picked = before.filter((other) => other !== id);
    else if (before.length < most) this.picked = [...before, id];
    else return toast(this.scene, `${most} at most`);
    playSound('tap', this.picked.includes(id) ? 1.3 : 0.85);
    for (const changed of new Set([...before, id])) this.drawCell(changed);
    this.describe(id);
  }

  private drawCell(id: PowerId): void {
    const { scene } = this;
    const { width, height } = CELL;
    const on = this.picked.includes(id);
    const crossed = on && this.options.most > 1;
    const off = this.options.taken.has(id);
    const cell = this.cells.get(id)!;
    cell.removeAll(true);
    cell.add([
      addPlate(scene, on && !crossed ? 'panel_purple' : 'well', 0, 0, width, height),
      addArt(scene, `power_${id}`, 0).setScale(ART_SCALE * 0.98).setPosition(0, -17).setAlpha(crossed || off ? 0.3 : 1),
      addText(scene, 0, 40, POWERS[id].displayName, 22, { fit: width - 14, color: crossed || off ? INKS.soft : INKS.white }),
    ]);
    if (crossed) cell.add(addArt(scene, 'ui_close', 0).setScale(ART_SCALE * 1).setPosition(0, -17));
  }

  private describe(id: PowerId | null): void {
    const { scene, detail, picked, options } = this;
    this.yes.setKind(picked.length > 0 ? 'teal' : 'off').setWords(options.confirm(picked.length));
    detail.removeAll(true);
    detail.add(addPlate(scene, 'well', 0, 0, DETAIL.width, DETAIL.height));
    if (id === null) return void detail.add(addText(scene, 0, 0, 'Tap a power to see what it does', 27, { color: INKS.soft }));
    const { displayName, effect } = POWERS[id];
    const left = -DETAIL.width / 2 + 116;
    const fit = DETAIL.width - 116 - 24;
    detail.add([
      addArt(scene, `power_${id}`, 0).setScale(ART_SCALE * 1.05).setPosition(-DETAIL.width / 2 + 60, 0),
      addText(scene, left, -38, displayName, 32, { originX: 0, fit }),
      addText(scene, left, 1, effect[0], 25, { originX: 0, fit }),
      addText(scene, left, 37, `Level ${MAX_POWER_LEVEL}: ${effect[MAX_POWER_LEVEL - 1]!}`, 23, { originX: 0, fit, color: INKS.power }),
    ]);
  }
}
