import type { Bus } from './sounds';
import { CUT_S, STRIPS } from './Voices';

/** The limiter lifts everything by about 6 dB and holds back whatever would then be too much. */
const LIMITER = { threshold: -10, knee: 6, ratio: 20, attack: 0.002, release: 0.14 } as const;
/** Peaks quicker than the limiter bend softly from here on, and end below full scale. */
const BEND_FROM = 0.8;
const CEILING = 0.96;
const DUCK_IN_S = 0.018;
const DUCK_OUT_S = 0.16;
/** Volume follows a slider without a crackle. */
const GLIDE_S = 0.03;

export interface Cue {
  readonly bus: Bus;
  /** In the context's time. */
  readonly at: number;
  readonly rate: number;
  readonly gain: number;
  /** -1 left to 1 right. */
  readonly pan: number;
}

interface Strip {
  readonly level: GainNode;
  /** Missing in some older browsers, which then play in the middle. */
  readonly pan: StereoPannerNode | null;
  bus: Bus | null;
  source: AudioBufferSourceNode | null;
}

/** Sliders are linear but ears are not. */
export const gainOf = (slider: number): number => slider * slider;

/**
 * The mixing desk: strips that sounds are played on, a volume for each bus, and one limiter at the
 * end so that no crowd of explosions can clip. Works the same in a live and an offline context.
 */
export class Desk {
  /** Music joins here, after the volume of the sounds. */
  readonly musicIn: GainNode;
  private readonly strips: readonly Strip[];
  private readonly buses: Readonly<Record<Bus, GainNode>>;
  private readonly volume: GainNode;
  /** What the action and the music are turned down by right now, and until when. */
  private ducked = { by: 0, until: 0 };

  constructor(private readonly context: BaseAudioContext) {
    const bend = context.createWaveShaper();
    bend.curve = bendCurve();
    bend.connect(context.destination);
    const limiter = context.createDynamicsCompressor();
    for (const [name, value] of Object.entries(LIMITER)) limiter[name as keyof typeof LIMITER].value = value;
    limiter.connect(bend);
    const gain = (into: AudioNode): GainNode => {
      const node = context.createGain();
      node.connect(into);
      return node;
    };
    this.volume = gain(limiter);
    this.musicIn = gain(limiter);
    this.buses = { action: gain(this.volume), moments: gain(this.volume), menu: gain(this.volume) };
    this.strips = Array.from({ length: STRIPS }, () => {
      const level = context.createGain();
      const pan = typeof context.createStereoPanner === 'function' ? context.createStereoPanner() : null;
      if (pan !== null) level.connect(pan);
      return { level, pan, bus: null, source: null };
    });
  }

  setVolume(slider: number): void {
    this.volume.gain.setTargetAtTime(gainOf(slider), this.context.currentTime, GLIDE_S);
  }

  start(index: number, buffer: AudioBuffer, { bus, at, rate, gain, pan }: Cue): void {
    const strip = this.strips[index]!;
    if (strip.bus !== bus) {
      const end = strip.pan ?? strip.level;
      end.disconnect();
      end.connect(this.buses[bus]);
      strip.bus = bus;
    }
    strip.source?.disconnect();
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(strip.level);
    strip.level.gain.cancelScheduledValues(0);
    strip.level.gain.setValueAtTime(gain, at);
    strip.pan?.pan.setValueAtTime(pan, at);
    source.start(at);
    strip.source = source;
  }

  /** Lets a strip fall silent, whether or not its sound has begun. */
  cut(index: number, at: number): void {
    const { source, level } = this.strips[index]!;
    level.gain.cancelScheduledValues(at);
    level.gain.setTargetAtTime(0, at, CUT_S / 3);
    source?.stop(at + CUT_S);
  }

  /** Makes room for a big moment. A smaller one never lifts a bigger one early. */
  duck(by: number, ms: number, at: number): void {
    const until = at + ms / 1000;
    if (at < this.ducked.until && by < this.ducked.by) return;
    this.ducked = { by, until };
    for (const { gain } of [this.buses.action, this.musicIn]) {
      gain.cancelScheduledValues(at);
      gain.setTargetAtTime(10 ** (-by / 20), at, DUCK_IN_S);
      gain.setTargetAtTime(1, until, DUCK_OUT_S);
    }
  }
}

function bendCurve(): Float32Array {
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    const over = Math.max(0, Math.abs(x) - BEND_FROM);
    // Reaches the ceiling at full scale, which is as far as a curve goes.
    curve[i] = Math.sign(x) * (Math.min(Math.abs(x), BEND_FROM) + (CEILING - BEND_FROM) * Math.sin((over / (1 - BEND_FROM)) * (Math.PI / 2)));
  }
  return curve;
}
