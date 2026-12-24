import type Phaser from 'phaser';
import { MAX_POWER_LEVEL, POWERS } from '../../sim/content/powers';
import { getStage } from '../../sim/modes/campaign';
import type { Run } from '../../sim/run/Run';
import { COLORS } from '../art/palette';
import { ART_SCALE } from '../art/sheets';
import { addArt } from '../art/sprites';
import { Button } from '../ui/Button';
import { Pips } from '../ui/meters';
import { Modal } from '../ui/Modal';
import { addPlate } from '../ui/plates';
import { INKS, addText, clockText, count } from '../ui/text';

const WIDTH = 672;
const POWER_ROW = 78;
const TILE = { width: 146, height: 92, gap: 8 } as const;

export interface PauseActions {
  readonly resume: () => void;
  readonly restart: () => void;
  readonly settings: () => void;
  readonly quit: () => void;
}

function whereabouts(run: Run): string {
  const { mode } = run;
  if (mode.stage !== null) return `Stage ${mode.stage}: ${getStage(mode.stage).name}`;
  return mode.id === 'endless' ? 'Endless' : 'Sprint';
}

/** Everything there is no room for while driving: numbers, powers and the ways out. */
export class PauseMenu {
  private modal: Modal | null = null;

  constructor(private readonly scene: Phaser.Scene) {}

  show(run: Run, actions: PauseActions): void {
    this.hide();
    const { scene } = this;
    const { owned } = run.powers;
    const rows = Math.max(1, owned.length);
    const powersTop = 268;
    const buttonsTop = powersTop + rows * POWER_ROW + 14;
    const modal = new Modal(scene, { title: 'Paused', width: WIDTH, height: buttonsTop + 372, onClose: actions.resume });
    this.modal = modal;
    const { body } = modal;
    body.add(addText(scene, 0, 104, whereabouts(run), 26, { color: INKS.teal }));

    const { stats, car } = run;
    const tiles: readonly (readonly [string, string])[] = [
      [run.mode.lengthMs === null ? 'Metres' : 'Time', run.mode.lengthMs === null ? count(run.metres) : clockText(run.timeMs)],
      ['Health', `${Math.ceil(car.health)}`],
      ['Raiders', count(stats.kills)],
      ['Scrap', `+${count(run.scrap)}`],
    ];
    tiles.forEach(([label, value], i) => {
      const x = (i - 1.5) * (TILE.width + TILE.gap);
      body.add([addPlate(scene, 'well', x, 184, TILE.width, TILE.height), addText(scene, x, 170, value, 34, { fit: TILE.width - 20 }), addText(scene, x, 206, label, 21, { color: INKS.soft })]);
    });

    if (owned.length === 0) body.add(addText(scene, 0, powersTop + POWER_ROW / 2, 'No powers yet: shoot a crate open', 27, { color: INKS.soft }));
    owned.forEach((id, i) => {
      const y = powersTop + (i + 0.5) * POWER_ROW;
      const level = run.powers.level(id);
      const { displayName, effect } = POWERS[id];
      body.add([
        addArt(scene, `power_${id}`, 0).setScale(ART_SCALE * 0.86).setPosition(-272, y),
        addText(scene, -226, y - 15, displayName, 29, { originX: 0, fit: 330 }),
        addText(scene, -226, y + 17, effect[level - 1]!, 22, { originX: 0, color: INKS.soft, fit: 500 }),
        new Pips(scene, 196, y - 15, MAX_POWER_LEVEL, COLORS.power, 34, 19).set(level),
      ]);
    });

    const button = (x: number, y: number, width: number, height: number, label: string, icon: 'ui_play' | 'ui_restart' | 'ui_settings' | 'ui_home', onPress: () => void): void => {
      const main = icon === 'ui_play';
      body.add(new Button(scene, x, y, { width, height, kind: main ? 'teal' : 'slate', label, size: main ? 46 : 30, icon, iconScale: main ? 0.9 : 0.66, onPress }));
    };
    button(0, buttonsTop + 66, 592, 116, 'Resume', 'ui_play', () => modal.close());
    button(-151, buttonsTop + 184, 290, 94, 'Restart', 'ui_restart', actions.restart);
    button(151, buttonsTop + 184, 290, 94, 'Settings', 'ui_settings', actions.settings);
    button(0, buttonsTop + 290, 592, 94, 'Leave for the garage', 'ui_home', actions.quit);
  }

  hide(): void {
    this.modal?.close();
    this.modal = null;
  }
}
