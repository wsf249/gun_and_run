import { getSettings, onSettingsChange } from '../save/session';
import { GameSound } from './GameSound';
import type { SoundId } from './patches';

/** The sound of this page. */
export const gameSound = new GameSound(() => getSettings());

/** Call once, at the start. */
export function installSound(): void {
  gameSound.install();
  onSettingsChange(() => gameSound.applyVolumes());
}

/** For anything that is tapped or shown outside a run. */
export function playSound(sound: SoundId, pitch = 1, delayMs = 0): void {
  gameSound.play({ sound, pitch, delayMs });
}
