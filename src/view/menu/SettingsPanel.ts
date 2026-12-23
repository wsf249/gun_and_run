import type Phaser from 'phaser';
import type { Settings } from '../../save/SaveData';
import { changeSettings, getSave, getSettings } from '../../save/session';
import { canVibrate, buzz } from '../haptics';
import { Button } from '../ui/Button';
import { Slider, Toggle } from '../ui/controls';
import { Modal, ask } from '../ui/Modal';
import { INKS, addText } from '../ui/text';

/** There is no track to play yet. Turning this on brings back its slider. */
const HAS_MUSIC = false;

const ROW = 92;
type Switch = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

export interface SettingsActions {
  /** Offers to start over; left out during a run. */
  readonly onReset?: () => void;
  /** Hears every change, for whatever is on screen already. */
  readonly onChange?: () => void;
  readonly onClose?: () => void;
}

/** Everything about the player's phone, ears and hands. Changes count at once. */
export function openSettings(scene: Phaser.Scene, { onReset, onChange, onClose }: SettingsActions = {}): Modal {
  const settings = getSettings();
  const volumes: readonly (readonly [string, 'sound' | 'music'])[] = [['Sound', 'sound'], ...(HAS_MUSIC ? ([['Music', 'music']] as const) : [])];
  const switches: readonly (readonly [string, Switch])[] = [
    ['Screen shake', 'shake'],
    ['Flashes and lightning', 'flashes'],
    ['Damage numbers', 'damageNumbers'],
    ['Left-handed', 'leftHanded'],
    ...(canVibrate() ? ([['Vibration', 'vibration']] as const) : []),
  ];
  const kept = getSave().isKept;
  const rows = volumes.length + switches.length;
  const bottom = 150 + rows * ROW;
  const height = bottom + (onReset === undefined ? 0 : 110) + (kept ? 0 : 80) + 10;
  const modal = new Modal(scene, { title: 'Settings', height, ...(onClose === undefined ? {} : { onClose }) });
  const { body } = modal;
  const change = (part: Partial<Settings>): void => {
    changeSettings(part);
    onChange?.();
  };
  const label = (words: string, y: number): void => void body.add(addText(scene, -270, y, words, 31, { originX: 0 }));

  volumes.forEach(([words, id], i) => {
    const y = 156 + i * ROW;
    label(words, y);
    body.add(new Slider(scene, 118, y, 260, settings[id], (value) => change({ [id]: value })));
  });
  switches.forEach(([words, id], i) => {
    const y = 156 + (volumes.length + i) * ROW;
    label(words, y);
    body.add(
      new Toggle(scene, 202, y, settings[id], (on) => {
        change({ [id]: on });
        if (id === 'vibration' && on) buzz(30);
      }),
    );
  });
  let y = bottom + 10;
  if (!kept) {
    body.add(addText(scene, 0, y + 12, 'This browser keeps nothing: your progress lasts until the page is closed.', 25, { color: INKS.soft, wrap: 540 }));
    y += 80;
  }
  if (onReset !== undefined) {
    const sure = (): void => {
      ask(scene, { title: 'Start over?', words: 'Scrap, cars, upgrades and best scores will be gone for good.', yes: 'Erase it all', no: 'Keep it', danger: true, onYes: onReset });
    };
    body.add(new Button(scene, 0, y + 38, { width: 330, height: 88, label: 'Reset progress', size: 28, onPress: sure }));
  }
  return modal;
}
