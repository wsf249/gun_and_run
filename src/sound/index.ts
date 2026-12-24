import { getSave, getSettings, onSettingsChange } from '../save/session';
import { GameSound } from './GameSound';
import type { SoundId } from './patches';
import { GUNS } from './RunSounds';

/** The sound of this page. */
export const gameSound = new GameSound(() => getSettings());

/** Call once, at the start. */
export function installSound(): void {
  // Someone new hears the road first, everyone else the garage.
  const { started, car } = getSave().data;
  gameSound.install(started ? ['tap', 'doors', GUNS[car], 'purchase', 'denied'] : [GUNS[car], 'squad', 'gate_tick', 'gate_good', 'tap']);
  onSettingsChange(() => gameSound.applyVolumes());
}

/** For anything that is tapped or shown outside a run. */
export function playSound(sound: SoundId, pitch = 1, delayMs = 0): void {
  gameSound.play({ sound, pitch, delayMs });
}
