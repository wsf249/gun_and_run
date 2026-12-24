import { Desk } from './Desk';
import type { SoundId } from './patches';
import { SOUNDS } from './sounds';
import { Voices } from './Voices';

/** What a moment asks for. Everything but the sound itself has a resting value. */
export interface Play {
  readonly sound: SoundId;
  /** 1 as it was made, 2 an octave up. */
  readonly pitch?: number;
  /** In dB, on top of the sound's own level. */
  readonly gain?: number;
  /** -1 left to 1 right. */
  readonly pan?: number;
  readonly delayMs?: number;
}

/** Plays finished sounds on a desk, as many as the voices allow. */
export class Mixer {
  readonly desk: Desk;
  private readonly voices = new Voices();

  constructor(
    private readonly context: BaseAudioContext,
    private readonly buffers: ReadonlyMap<SoundId, AudioBuffer>,
  ) {
    this.desk = new Desk(context);
  }

  voicesAt(now: number): number {
    return this.voices.countAt(now);
  }

  /** `now` is the context's time unless a tool plans ahead. Returns whether it will be heard. */
  play({ sound, pitch = 1, gain = 0, pan = 0, delayMs = 0 }: Play, now = this.context.currentTime): boolean {
    const buffer = this.buffers.get(sound);
    if (buffer === undefined) return false;
    const { bus, spread, duck } = SOUNDS[sound];
    const rate = pitch * (1 + (Math.random() * 2 - 1) * spread);
    const at = now + delayMs / 1000;
    const place = this.voices.admit(sound, now, at, buffer.duration / rate);
    if (place === null) return false;
    if (place.cut !== null) this.desk.cut(place.cut, now);
    this.desk.start(place.strip, buffer, { bus, at, rate, gain: 10 ** (gain / 20), pan });
    if (duck !== undefined) this.desk.duck(duck.by, duck.ms, at);
    return true;
  }

  /** The run stands still: everything that belongs to it falls silent. */
  hush(now = this.context.currentTime): void {
    for (const strip of this.voices.drop(now, (id) => SOUNDS[id].bus !== 'menu')) this.desk.cut(strip, now);
  }
}
