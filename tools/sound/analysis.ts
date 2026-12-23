import { Weighting, loudnessOf, peakOf } from '../../src/sound/loudness';

const FRAME = 1024;
/** Edges of the bands that fingerprints use, in Hz: about three to an octave. */
const BANDS = Array.from({ length: 22 }, (_, i) => 90 * 2 ** (i / 3));
/** A phone's own speaker gives little below this. */
const PHONE_HZ = 400;

/** Power per frequency bin of one windowed frame. */
export function spectrum(samples: ArrayLike<number>, start: number, size = FRAME): Float64Array {
  const [re, im] = [new Float64Array(size), new Float64Array(size)];
  const bits = Math.log2(size);
  for (let i = 0; i < size; i++) {
    let j = 0;
    for (let b = 0; b < bits; b++) j |= ((i >> b) & 1) << (bits - 1 - b);
    re[j] = (samples[start + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  }
  for (let span = 2; span <= size; span *= 2) {
    for (let k = 0; k < span / 2; k++) {
      const [c, s] = [Math.cos((-2 * Math.PI * k) / span), Math.sin((-2 * Math.PI * k) / span)];
      for (let i = k; i < size; i += span) {
        const j = i + span / 2;
        const [x, y] = [re[j]! * c - im[j]! * s, re[j]! * s + im[j]! * c];
        [re[j], im[j]] = [re[i]! - x, im[i]! - y];
        re[i]! += x;
        im[i]! += y;
      }
    }
  }
  return Float64Array.from({ length: size / 2 }, (_, i) => re[i]! ** 2 + im[i]! ** 2);
}

/** Takes away what a phone's speaker can't play. */
export function onPhone(samples: ArrayLike<number>, rate: number): Float32Array {
  const keep = Math.exp((-2 * Math.PI * PHONE_HZ) / rate);
  let out = Float32Array.from(samples as ArrayLike<number>);
  for (let pass = 0; pass < 2; pass++) {
    let [last, high] = [0, 0];
    out = out.map((x) => {
      high = keep * (high + x - last);
      last = x;
      return high;
    });
  }
  return out;
}

export interface Measured {
  readonly seconds: number;
  readonly loudness: number;
  readonly onPhone: number;
  readonly peak: number;
  /** Mean of all samples: anything but nothing is wasted and clicks. */
  readonly offset: number;
  /** Where the middle of the sound lies, in Hz. */
  readonly center: number;
  /** Share of energy per band, early, middle and late, as heard. Compare with `likeness`. */
  readonly print: readonly number[];
}

export function measure(samples: Float32Array, rate: number): Measured {
  const weighting = new Weighting(rate);
  const heard = new Float32Array(samples.length);
  weighting.each(samples, (value, i) => (heard[i] = value));
  const print = new Array<number>(BANDS.length * 3).fill(0);
  let [weighted, all] = [0, 0];
  const hop = FRAME / 2;
  const frames = Math.max(1, Math.ceil(samples.length / hop));
  for (let f = 0; f < frames; f++) {
    spectrum(heard, f * hop).forEach((power, bin) => {
      const hz = (bin * rate) / FRAME;
      weighted += power * Math.log(Math.max(20, hz));
      all += power;
      const band = BANDS.filter((edge) => hz >= edge).length - 1;
      if (band >= 0) print[Math.min(2, Math.floor((f * hop * 3) / (0.45 * rate))) * BANDS.length + band]! += power;
    });
  }
  const length = Math.hypot(...print.map(Math.sqrt)) || 1;
  return {
    seconds: samples.length / rate,
    loudness: loudnessOf(samples, weighting),
    onPhone: loudnessOf(onPhone(samples, rate), weighting),
    peak: peakOf(samples),
    offset: samples.reduce((sum, x) => sum + x, 0) / samples.length,
    center: Math.exp(weighted / all),
    print: print.map((power) => Math.sqrt(power) / length),
  };
}

/** 1 for the same colour and shape, 0 for nothing in common. */
export const likeness = (a: Measured, b: Measured): number => a.print.reduce((sum, x, i) => sum + x * b.print[i]!, 0);

/** 16-bit WAV, one array per channel. */
export function toWav(channels: readonly ArrayLike<number>[], rate: number): Uint8Array {
  const count = channels[0]!.length;
  const size = count * channels.length * 2;
  const view = new DataView(new ArrayBuffer(44 + size));
  const text = (at: number, words: string): void => [...words].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + size, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * channels.length * 2, true);
  view.setUint16(32, channels.length * 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, size, true);
  for (let i = 0; i < count; i++) channels.forEach((samples, c) => view.setInt16(44 + (i * channels.length + c) * 2, Math.max(-1, Math.min(1, samples[i]!)) * 32767, true));
  return new Uint8Array(view.buffer);
}
