import { PATCHES } from './patches';
import { ALL_SOUNDS, SOUNDS } from './sounds';
import { renderNow } from './synth';

/** Makes every sound away from the game, and hands each over as soon as it is done. */
for (const id of ALL_SOUNDS) {
  const samples = renderNow(PATCHES[id], SOUNDS[id].level);
  postMessage({ id, samples }, { transfer: [samples.buffer] });
}
