import { PATCHES, type SoundId } from './patches';
import { SOUNDS } from './sounds';
import { renderNow } from './synth';

/** Makes the sounds it is asked for away from the game, and hands each over as soon as it is done. */
onmessage = ({ data }: MessageEvent<readonly SoundId[]>) => {
  for (const id of data) {
    const samples = renderNow(PATCHES[id], SOUNDS[id].level);
    postMessage({ id, samples }, { transfer: [samples.buffer] });
  }
};
