import { Rng } from '../sim/rng';
import { PEAK, Weighting, loudnessOf, peakOf } from './loudness';

/** Enough for everything a phone's speaker can do, at two thirds of the memory of 48 kHz. */
export const SAMPLE_RATE = 32_000;

/** One value, or a slide from the first to the second over the life of the layer. */
type Slide = number | readonly [from: number, to: number];

export interface Layer {
  readonly wave: 'sine' | 'triangle' | 'saw' | 'square' | 'noise';
  /** In Hz. */
  readonly freq?: Slide;
  /** Plays these one after another, as multiples of `freq`. */
  readonly notes?: readonly number[];
  readonly noteS?: number;
  /** Seconds. After `attack` and `hold` it dies away by 60 dB within `decay`. */
  readonly at?: number;
  readonly attack?: number;
  readonly hold?: number;
  readonly decay: number;
  readonly gain?: number;
  readonly filter?: { readonly kind: 'low' | 'high' | 'band'; readonly freq: Slide; readonly q?: number };
  /** Another sine that bends the phase: bells, metal, growls. `fade` is how long the bend lasts. */
  readonly fm?: { readonly ratio: number; readonly index: number; readonly fade: number };
  readonly wobble?: { readonly hz: number; readonly pitch?: number; readonly volume?: number };
  /** For noise: that many separate pops a second instead of a steady hiss. */
  readonly pops?: number;
}

export interface Patch {
  readonly layers: readonly Layer[];
  /** Pushes everything into soft clipping: thicker and grittier. */
  readonly drive?: number;
  readonly echo?: { readonly afterS: number; readonly gain: number };
}

const TAU = Math.PI * 2;
const MIN_ATTACK_S = 0.0015;
/** Nothing may end or start with a click. */
const FADE_S = 0.006;
/** Work between two chances to stop for a while. */
const SLICE = 4096;

const lengthOf = ({ at = 0, attack = 0, hold = 0, decay }: Layer): number => at + Math.max(MIN_ATTACK_S, attack) + hold + decay;

export function secondsOf({ layers, echo }: Patch): number {
  return Math.max(...layers.map(lengthOf)) + (echo === undefined ? 0 : echo.afterS * 2);
}

const slideAt = (slide: Slide, t: number): number => (typeof slide === 'number' ? slide : slide[0] * Math.pow(slide[1] / slide[0], t));

/** Rounds the corner of a saw or square, which would otherwise ring at odd pitches. */
function smoothCorner(phase: number, step: number): number {
  if (phase < step) {
    const t = phase / step;
    return t + t - t * t - 1;
  }
  if (phase > 1 - step) {
    const t = (phase - 1) / step;
    return t * t + t + t + 1;
  }
  return 0;
}

/**
 * Makes one sound, a slice at a time, so that it can be spread over many frames. `level` is how
 * loud it will be, see `loudnessOf`. The same patch always gives the same samples.
 */
export function* render(patch: Patch, level: number): Generator<void, Float32Array, void> {
  const out = new Float32Array(Math.ceil(secondsOf(patch) * SAMPLE_RATE));
  const rng = new Rng(0x5eed);
  for (const layer of patch.layers) yield* addLayer(out, layer, rng);
  const { drive = 0, echo } = patch;
  if (echo !== undefined) {
    const after = Math.round(echo.afterS * SAMPLE_RATE);
    for (let i = after; i < out.length; i++) out[i]! += out[i - after]! * echo.gain;
  }
  if (drive > 0) for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]! * drive);
  yield;
  settle(out);
  yield;
  const weighting = new Weighting(SAMPLE_RATE);
  const gain = Math.min(10 ** ((level - loudnessOf(out, weighting)) / 20), PEAK / peakOf(out));
  for (let i = 0; i < out.length; i++) out[i]! *= gain;
  return out;
}

/** All of it at once, for tools and tests. */
export function renderNow(patch: Patch, level: number): Float32Array {
  const steps = render(patch, level);
  for (;;) {
    const { done, value } = steps.next();
    if (done === true) return value;
  }
}

function* addLayer(out: Float32Array, layer: Layer, rng: Rng): Generator<void, void, void> {
  const { wave, freq = 440, notes, noteS = 0.08, at = 0, hold = 0, decay, gain = 1, filter, fm, wobble, pops } = layer;
  const attack = Math.max(MIN_ATTACK_S, layer.attack ?? 0);
  const start = Math.round(at * SAMPLE_RATE);
  const count = Math.min(out.length - start, Math.round((attack + hold + decay) * SAMPLE_RATE));
  const fall = Math.exp(-6.9 / (decay * SAMPLE_RATE));
  let [phase, bend, envelope, low, band, pop] = [0, 0, 1, 0, 0, 0];
  // Filter numbers change slowly, so they are worked out now and then.
  let [g, k, a1] = [0, 0, 0];
  let hz = 0;
  for (let i = 0; i < count; i++) {
    const seconds = i / SAMPLE_RATE;
    const t = i / count;
    if (i % 32 === 0) {
      const note = notes === undefined ? 1 : notes[Math.min(notes.length - 1, Math.floor(seconds / noteS))]!;
      hz = slideAt(freq, t) * note;
      if (filter !== undefined) {
        g = Math.tan((Math.PI * Math.min(SAMPLE_RATE * 0.45, slideAt(filter.freq, t))) / SAMPLE_RATE);
        k = 1 / (filter.q ?? 0.7);
        a1 = 1 / (1 + g * (g + k));
      }
    }
    const swing = wobble === undefined ? 0 : Math.sin(TAU * wobble.hz * seconds);
    const step = (hz * (1 + swing * (wobble?.pitch ?? 0))) / SAMPLE_RATE;
    phase += step;
    phase -= Math.floor(phase);
    let value: number;
    if (wave === 'noise') {
      const hiss = rng.next() * 2 - 1;
      if (pops === undefined) value = hiss;
      else {
        if (rng.next() < pops / SAMPLE_RATE) pop = 1;
        value = hiss * pop;
        pop *= 0.988;
      }
    } else if (wave === 'saw') value = 2 * phase - 1 - smoothCorner(phase, step);
    else if (wave === 'square') value = (phase < 0.5 ? 1 : -1) + smoothCorner(phase, step) - smoothCorner((phase + 0.5) % 1, step);
    else if (wave === 'triangle') value = 1 - 4 * Math.abs(phase - 0.5);
    else {
      let bent = 0;
      if (fm !== undefined) {
        bend += step * fm.ratio;
        bend -= Math.floor(bend);
        bent = fm.index * Math.exp(-seconds / fm.fade) * Math.sin(TAU * bend);
      }
      value = Math.sin(TAU * phase + bent);
    }
    if (filter !== undefined) {
      const v3 = value - low;
      const v1 = a1 * (band + g * v3);
      const v2 = low + g * v1;
      band = 2 * v1 - band;
      low = 2 * v2 - low;
      value = filter.kind === 'low' ? v2 : filter.kind === 'band' ? v1 * k : value - k * v1 - v2;
    }
    if (seconds < attack) envelope = seconds / attack;
    else if (seconds < attack + hold) envelope = 1;
    else envelope *= fall;
    out[start + i]! += value * envelope * gain * (1 + swing * (wobble?.volume ?? 0));
    if (i % SLICE === SLICE - 1) yield;
  }
}

/** Takes out anything too low to hear, and fades both ends to nothing. */
function settle(out: Float32Array): void {
  const keep = Math.exp((-TAU * 45) / SAMPLE_RATE);
  let [last, high] = [0, 0];
  const fade = Math.round(FADE_S * SAMPLE_RATE);
  for (let i = 0; i < out.length; i++) {
    const value = out[i]!;
    high = keep * (high + value - last);
    last = value;
    out[i] = high * Math.min(1, i / 16, (out.length - 1 - i) / fade);
  }
}
