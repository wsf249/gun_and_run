import { Mixer, type Play } from './Mixer';
import { Music, TRACK, type Intensity } from './music';
import { PATCHES, type SoundId } from './patches';
import { ALL_SOUNDS, SOUNDS } from './sounds';
import { SAMPLE_RATE, render } from './synth';

/** Work on making sounds per turn, and the pause after it: play must not stutter for them. */
const SLICE_MS = 4;
const PAUSE_MS = 12;
/** A sound that was asked for while the browser was still waking up is heard if it is this fresh. */
const WAKING_MS = 350;
/** Between two looks at the clock of a context that says it is running. */
const STUCK_AFTER_MS = 500;

export interface Volumes {
  readonly sound: number;
  readonly music: number;
}

/**
 * The game's one voice. Browsers only allow sound after a tap, take it away for calls and other
 * tabs, and may refuse it altogether; whatever happens, asking for a sound is always safe.
 */
export class GameSound {
  private readonly buffers = new Map<SoundId, AudioBuffer>();
  private context: AudioContext | null = null;
  private mixer: Mixer | null = null;
  private music: Music | null = null;
  private refused = false;
  private wokenAt = -Infinity;
  private clock = { at: 0, time: -1 };
  private intensity: Intensity = 0;

  constructor(private readonly volumes: () => Volumes) {}

  /** Starts making the sounds and listening for the first tap. Call once. */
  install(): void {
    this.makeSounds();
    // A finger counts when it is lifted, a mouse button when it goes down.
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) {
      window.addEventListener(type, (event) => {
        if (event.type !== 'pointerdown' || (event as PointerEvent).pointerType === 'mouse') this.wake();
      }, { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', () => this.follow(!document.hidden));
    window.addEventListener('pagehide', () => this.follow(false));
    window.addEventListener('pageshow', () => this.follow(true));
  }

  /** How many sounds are ready, for the gallery and tests. */
  get ready(): number {
    return this.buffers.size;
  }

  play(cue: Play): void {
    const { context, mixer } = this;
    if (context === null || mixer === null || this.volumes().sound === 0) return;
    // While it sleeps its clock stands still, and everything would sound at once on waking.
    if (context.state !== 'running' && performance.now() - this.wokenAt > WAKING_MS) return;
    mixer.play(cue);
  }

  /** Silences the run, not the menus. */
  hush(): void {
    this.mixer?.hush();
  }

  /** The volumes have changed. */
  applyVolumes(): void {
    const { sound, music } = this.volumes();
    this.mixer?.desk.setVolume(sound);
    this.music?.setVolume(music);
  }

  setIntensity(intensity: Intensity): void {
    this.intensity = intensity;
    this.music?.setIntensity(intensity);
  }

  /** Called on every tap: opens the sound the first time, and brings it back after a call. */
  private wake(): void {
    if (this.refused) return;
    if (this.context === null) this.open();
    const { context } = this;
    if (context === null) return;
    if (context.state === 'running') {
      this.replaceIfStuck(context);
      return;
    }
    this.wokenAt = performance.now();
    // iPhones have a state of their own, `interrupted`, which also ends this way.
    context.resume().catch(() => {});
  }

  private open(): void {
    try {
      const context = new AudioContext({ latencyHint: 'interactive' });
      this.mixer = new Mixer(context, this.buffers);
      this.context = context;
      if (TRACK !== null) {
        this.music = new Music(context, this.mixer.desk.musicIn, TRACK);
        this.music.setIntensity(this.intensity);
        void this.music.load();
      }
      this.applyVolumes();
    } catch {
      this.refused = true;
    }
  }

  /** Some phones come back from a call with a context that claims to run but never moves on. */
  private replaceIfStuck(context: AudioContext): void {
    const now = performance.now();
    const { at, time } = this.clock;
    if (now - at < STUCK_AFTER_MS) return;
    this.clock = { at: now, time: context.currentTime };
    if (context.currentTime !== time) return;
    context.close().catch(() => {});
    this.open();
    this.wokenAt = now;
    this.context?.resume().catch(() => {});
  }

  private follow(visible: boolean): void {
    const { context } = this;
    if (context === null) return;
    if (visible) context.resume().catch(() => {});
    else {
      this.mixer?.hush();
      context.suspend().catch(() => {});
    }
  }

  /** Bit by bit, between frames. A sound asked for before its turn is simply not heard. */
  private makeSounds(): void {
    const waiting = [...ALL_SOUNDS];
    let steps: ReturnType<typeof render> | null = null;
    const work = (): void => {
      const until = performance.now() + SLICE_MS;
      while (performance.now() < until) {
        const id = waiting[0];
        if (id === undefined) return;
        steps ??= render(PATCHES[id], SOUNDS[id].level);
        const { done, value } = steps.next();
        if (done !== true) continue;
        steps = null;
        waiting.shift();
        try {
          const buffer = new AudioBuffer({ length: value.length, sampleRate: SAMPLE_RATE });
          buffer.getChannelData(0).set(value);
          this.buffers.set(id, buffer);
        } catch {
          // No audio here at all, so there is nothing to make sounds for.
          this.refused = true;
          return;
        }
      }
      setTimeout(work, PAUSE_MS);
    };
    setTimeout(work, PAUSE_MS);
  }
}
