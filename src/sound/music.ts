import { gainOf } from './Desk';

/**
 * How far along a run is, for music in layers: 0 on the road and in menus, 1 with an elite on the
 * road, 2 with the last boss or in the sprint's charge.
 */
export type Intensity = 0 | 1 | 2;

export interface Track {
  /**
   * Loops of exactly the same length, in `public/`, that play together. Each is heard from its
   * intensity on: one file with `from: 0` is a plain track.
   */
  readonly layers: readonly { readonly file: string; readonly from: Intensity }[];
  /** 1 leaves the files as loud as they are; music usually wants to sit well below the sounds. */
  readonly gain: number;
}

/**
 * THE MUSIC. To add some, put the file in `public/music/` and name it here; the slider in the
 * settings appears by itself. A minute or two is plenty, as it is kept unpacked in memory (about
 * 20 MB a minute in stereo). MP3 leaves a small gap at the loop; M4A and WAV don't.
 *
 *   export const TRACK: Track | null = {
 *     layers: [{ file: 'music/road.m4a', from: 0 }, { file: 'music/drums.m4a', from: 1 }],
 *     gain: 0.5,
 *   };
 */
export const TRACK: Track | null = null;

const FADE_S = 0.5;

/** Plays a track in step with itself, layer by layer. Sounds push it down through `into`. */
export class Music {
  private readonly volume: GainNode;
  private readonly layers: { readonly gain: GainNode; readonly from: Intensity }[] = [];
  private intensity: Intensity = 0;

  constructor(
    private readonly context: BaseAudioContext,
    into: AudioNode,
    private readonly track: Track,
  ) {
    this.volume = context.createGain();
    this.volume.gain.value = 0;
    this.volume.connect(into);
  }

  /** Any layer that can't be had keeps the whole track silent, and the game going. */
  async load(): Promise<void> {
    try {
      const buffers = await Promise.all(
        this.track.layers.map(async ({ file }) => this.context.decodeAudioData(await (await fetch(file)).arrayBuffer())),
      );
      const at = this.context.currentTime + 0.1;
      buffers.forEach((buffer, i) => {
        const { from } = this.track.layers[i]!;
        const gain = this.context.createGain();
        gain.gain.value = Number(from <= this.intensity);
        gain.connect(this.volume);
        const source = this.context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(gain);
        source.start(at);
        this.layers.push({ gain, from });
      });
    } catch (error) {
      console.warn('No music:', error);
    }
  }

  setVolume(slider: number): void {
    this.volume.gain.setTargetAtTime(gainOf(slider) * this.track.gain, this.context.currentTime, FADE_S / 3);
  }

  setIntensity(intensity: Intensity): void {
    if (intensity === this.intensity) return;
    this.intensity = intensity;
    for (const { gain, from } of this.layers) gain.gain.setTargetAtTime(Number(from <= intensity), this.context.currentTime, FADE_S);
  }
}
