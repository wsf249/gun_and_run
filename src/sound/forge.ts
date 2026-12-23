import { PATCHES, type SoundId } from './patches';
import { ALL_SOUNDS, SOUNDS } from './sounds';
import { render } from './synth';

/** Work per turn without a worker, and the pause after it: play must not stutter for sounds. */
const SLICE_MS = 4;
const PAUSE_MS = 12;

/** Takes a finished sound. Returns false if it has no use for more. */
export type Taker = (id: SoundId, samples: Float32Array) => boolean;

/**
 * Makes all sounds, one after another: in a worker, or bit by bit where there is none. A slow phone
 * needs seconds for all of them, so those in `first` are made before the rest.
 */
export function forgeSounds(take: Taker, first: readonly SoundId[] = []): void {
  const waiting = new Set([...first, ...ALL_SOUNDS]);
  try {
    const worker = new Worker(new URL('./forgeWorker.ts', import.meta.url), { type: 'module' });
    worker.postMessage([...waiting]);
    worker.onmessage = ({ data }: MessageEvent<{ id: SoundId; samples: Float32Array }>) => {
      waiting.delete(data.id);
      if (!take(data.id, data.samples) || waiting.size === 0) worker.terminate();
    };
    worker.onerror = () => {
      worker.terminate();
      forgeBetweenFrames([...waiting], take);
    };
  } catch {
    forgeBetweenFrames([...waiting], take);
  }
}

function forgeBetweenFrames(waiting: SoundId[], take: Taker): void {
  let steps: ReturnType<typeof render> | null = null;
  const work = (): void => {
    const until = performance.now() + SLICE_MS;
    while (performance.now() < until) {
      const [id] = waiting;
      if (id === undefined) return;
      steps ??= render(PATCHES[id], SOUNDS[id].level);
      const { done, value } = steps.next();
      if (done !== true) continue;
      steps = null;
      waiting.shift();
      if (!take(id, value)) return;
    }
    setTimeout(work, PAUSE_MS);
  };
  setTimeout(work, PAUSE_MS);
}
