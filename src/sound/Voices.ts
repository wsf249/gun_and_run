import type { SoundId } from './patches';
import { SOUNDS } from './sounds';

/** More than this at once is only noise, and work for a slow phone. */
export const MOST_VOICES = 20;
/** Spare strips on the desk, for voices that are fading out because another took their place. */
export const STRIPS = MOST_VOICES + 8;
/** How long a voice takes to fade when it is cut off. */
export const CUT_S = 0.012;

interface Voice {
  readonly id: SoundId;
  readonly strip: number;
  readonly from: number;
  readonly until: number;
}

export interface Admission {
  readonly strip: number;
  /** A strip that has to fall silent for it, or null. */
  readonly cut: number | null;
}

/**
 * Decides what gets to sound when everything happens at once. Knows nothing about audio: it is
 * given times in seconds and hands out strips of the mixing desk.
 */
export class Voices {
  private playing: Voice[] = [];
  private readonly lastAt = new Map<SoundId, number>();
  /** Until when a strip is busy, cut-off tails included. */
  private readonly busy = new Array<number>(STRIPS).fill(0);

  /** How many are sounding, or waiting for their moment. */
  countAt(now: number): number {
    return this.playing.filter((voice) => voice.until > now).length;
  }

  /** `at` may lie a little ahead of `now`. Returns null if the sound has to be left out. */
  admit(id: SoundId, now: number, at: number, seconds: number): Admission | null {
    const { gapMs, voices, priority } = SOUNDS[id];
    const last = this.lastAt.get(id);
    if (last !== undefined && at < last + gapMs / 1000 && at > last - gapMs / 1000) return null;
    this.playing = this.playing.filter((voice) => voice.until > now);
    const same = this.playing.filter((voice) => voice.id === id);
    let loser: Voice | null = null;
    if (same.length >= voices) loser = oldest(same);
    else if (this.playing.length >= MOST_VOICES) {
      const least = Math.min(...this.playing.map((voice) => SOUNDS[voice.id].priority));
      if (least > priority) return null;
      loser = oldest(this.playing.filter((voice) => SOUNDS[voice.id].priority === least));
    }
    const strip = this.busy.findIndex((until) => until <= now);
    if (strip < 0) return null;
    if (loser !== null) {
      this.playing.splice(this.playing.indexOf(loser), 1);
      this.busy[loser.strip] = Math.min(this.busy[loser.strip]!, now + CUT_S * 2);
    }
    this.lastAt.set(id, at);
    this.playing.push({ id, strip, from: at, until: at + seconds });
    this.busy[strip] = at + seconds;
    return { strip, cut: loser?.strip ?? null };
  }

  /** Drops everything that `wanted` picks and returns the strips to silence. */
  drop(now: number, wanted: (id: SoundId) => boolean): readonly number[] {
    const gone = this.playing.filter((voice) => wanted(voice.id));
    this.playing = this.playing.filter((voice) => !gone.includes(voice));
    for (const { strip } of gone) this.busy[strip] = Math.min(this.busy[strip]!, now + CUT_S * 2);
    return gone.map(({ strip }) => strip);
  }
}

const oldest = (voices: readonly Voice[]): Voice => voices.reduce((a, b) => (b.from < a.from ? b : a));
