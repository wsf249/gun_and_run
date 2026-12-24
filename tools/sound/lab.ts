import type { CarId } from '../../src/sim/content/cars';
import { stageMode } from '../../src/sim/modes/campaign';
import { ENDLESS } from '../../src/sim/modes/endless';
import { SPRINT } from '../../src/sim/modes/sprint';
import type { ModeConfig } from '../../src/sim/modes/types';
import { Weighting, peakOf } from '../../src/sound/loudness';
import { Mixer, type Play } from '../../src/sound/Mixer';
import { PATCHES, type SoundId } from '../../src/sound/patches';
import { RunSounds } from '../../src/sound/RunSounds';
import { ALL_SOUNDS, SOUNDS } from '../../src/sound/sounds';
import { SAMPLE_RATE, renderNow } from '../../src/sound/synth';
import { loadoutFor } from '../balance/report';
import { playRun, type PlayOptions } from '../balance/play';
import { measure, spectrum, toWav } from './analysis';

/** Runs in a page (see `scripts/sound.mjs`), as only a browser has the real mixing desk. */
const made = new Map<SoundId, Float32Array>();
for (const id of ALL_SOUNDS) made.set(id, renderNow(PATCHES[id], SOUNDS[id].level));

const base64 = (bytes: Uint8Array): string => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};

export const soundTable = () => ALL_SOUNDS.map((id) => ({ id, ...SOUNDS[id], ...measure(made.get(id)!, SAMPLE_RATE) }));
export const soundWavs = () => ALL_SOUNDS.map((id) => [id, base64(toWav([made.get(id)!], SAMPLE_RATE))] as const);

const CELL = { width: 300, height: 170, wave: 54 } as const;
const COLUMNS = 6;
const LONGEST_S = 1.6;

/** A picture of every sound: its shape above, its frequencies (90 Hz to 14 kHz) below. */
export function contactSheet(): string {
  const canvas = document.createElement('canvas');
  canvas.width = COLUMNS * CELL.width;
  canvas.height = Math.ceil(ALL_SOUNDS.length / COLUMNS) * CELL.height;
  const paint = canvas.getContext('2d')!;
  paint.fillStyle = '#10141a';
  paint.fillRect(0, 0, canvas.width, canvas.height);
  ALL_SOUNDS.forEach((id, n) => {
    const samples = made.get(id)!;
    const [x0, y0] = [(n % COLUMNS) * CELL.width + 6, Math.floor(n / COLUMNS) * CELL.height + 18];
    const width = CELL.width - 12;
    const span = Math.max(0.25, Math.min(LONGEST_S, samples.length / SAMPLE_RATE));
    const peak = peakOf(samples);
    paint.fillStyle = '#6fe9d8';
    for (let x = 0; x < width; x++) {
      const [from, to] = [x, x + 1].map((at) => Math.floor((at / width) * span * SAMPLE_RATE)) as [number, number];
      const high = peakOf(samples.subarray(Math.min(from, samples.length), Math.min(to, samples.length)));
      paint.fillRect(x0 + x, y0 + CELL.wave / 2 - (high / peak) * (CELL.wave / 2), 1, Math.max(1, (high / peak) * CELL.wave));
    }
    const tall = CELL.height - CELL.wave - 30;
    for (let x = 0; x < width; x += 2) {
      const bins = spectrum(samples, Math.floor((x / width) * span * SAMPLE_RATE) - 256, 512);
      for (let y = 0; y < tall; y += 2) {
        const hz = 90 * (14_000 / 90) ** (1 - y / tall);
        const db = 10 * Math.log10(bins[Math.min(bins.length - 1, Math.round((hz * 512) / SAMPLE_RATE))]! / peak ** 2 + 1e-9);
        const heat = Math.max(0, Math.min(1, (db + 25) / 55));
        paint.fillStyle = `hsl(${260 - heat * 210} 85% ${6 + heat * 58}%)`;
        paint.fillRect(x0 + x, y0 + CELL.wave + 4 + y, 2, 2);
      }
    }
    paint.fillStyle = '#ffffff';
    paint.font = '12px monospace';
    paint.fillText(`${id}  ${(samples.length / SAMPLE_RATE).toFixed(2)}s ${SOUNDS[id].level}dB`, x0, y0 - 5);
  });
  return canvas.toDataURL('image/png').split(',')[1]!;
}

interface Scene {
  readonly name: string;
  readonly mode: ModeConfig;
  readonly car: CarId;
  readonly seed: number;
  readonly fromMs: number;
  readonly options: PlayOptions;
}

const SCENES: readonly Scene[] = [
  { name: 'sprint', mode: SPRINT, car: 'rustbucket', seed: 3, fromMs: 0, options: {} },
  { name: 'stage1', mode: stageMode(1), car: 'rustbucket', seed: 3, fromMs: 40_000, options: loadoutFor(1) },
  { name: 'busy-fight', mode: stageMode(10), car: 'rustbucket', seed: 5, fromMs: 60_000, options: { ...loadoutFor(10), squad: 50, godMode: true } },
  { name: 'endless-longhorn', mode: ENDLESS, car: 'longhorn', seed: 4, fromMs: 180_000, options: { squad: 60, godMode: true } },
  { name: 'overlord', mode: stageMode(10), car: 'mule', seed: 2, fromMs: 268_000, options: { ...loadoutFor(10), godMode: true } },
];
const LENGTH_S = 60;
const OUT_RATE = 48_000;

/** Thrown to leave a run once enough of it has been heard. */
class Enough extends Error {}

/** Lets a bot play, puts a minute of it through the real desk, and measures what comes out. */
async function hearScene({ name, mode, car, seed, fromMs, options }: Scene) {
  const cues: { readonly at: number; readonly cue: Play }[] = [];
  let sounds: RunSounds | null = null;
  let heard = 0;
  const listeners: PlayOptions = {
    onStep: (run) => {
      sounds ??= new RunSounds(run, (cue) => cues.push({ at: heard, cue }));
      heard = (run.timeMs - fromMs) / 1000;
      if (heard > LENGTH_S - 1) throw new Enough();
      if (heard >= 0) sounds.update();
    },
    onEvent: (event) => {
      if (heard >= 0) sounds?.hear(event);
    },
  };
  try {
    playRun(seed, { ...options, ...listeners, mode, car, bot: 'average' });
  } catch (error) {
    if (!(error instanceof Enough)) throw error;
  }
  const context = new OfflineAudioContext(2, LENGTH_S * OUT_RATE, OUT_RATE);
  const buffers = new Map([...made].map(([id, samples]) => {
    const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
    buffer.getChannelData(0).set(samples);
    return [id, buffer] as const;
  }));
  const mixer = new Mixer(context, buffers);
  const counts: number[] = [];
  let played = 0;
  // At the moment each is due, like in the game: the desk uses its strips over and over.
  const moments = new Map<number, Play[]>();
  for (const { at, cue } of cues) {
    const tick = Math.floor((at * OUT_RATE) / 128);
    moments.set(tick, [...(moments.get(tick) ?? []), cue]);
  }
  for (const [tick, together] of moments) {
    void context.suspend((tick * 128) / OUT_RATE).then(() => {
      for (const cue of together) if (mixer.play(cue)) played += 1;
      counts.push(mixer.voicesAt(context.currentTime));
      void context.resume();
    });
  }
  const result = await context.startRendering();
  const [left, right] = [result.getChannelData(0), result.getChannelData(1)];
  const energy = new Float32Array(left.length);
  for (const channel of [left, right]) new Weighting(OUT_RATE).each(channel, (value, i) => (energy[i]! += value * value));
  /** In dB, over windows of this length. */
  const windows = (seconds: number): number[] => {
    const size = seconds * OUT_RATE;
    return Array.from({ length: Math.floor(energy.length / size) }, (_, w) => -0.691 + 10 * Math.log10(energy.subarray(w * size, (w + 1) * size).reduce((a, b) => a + b, 0) / size + 1e-12));
  };
  const short = windows(0.4).sort((a, b) => a - b);
  const loud = windows(3);
  return {
    name,
    asked: cues.length,
    played,
    perSecond: played / LENGTH_S,
    voices: { mean: counts.reduce((a, b) => a + b, 0) / counts.length, most: Math.max(...counts) },
    peak: Math.max(peakOf(left), peakOf(right)),
    average: 10 * Math.log10(loud.reduce((sum, db) => sum + 10 ** (db / 10), 0) / loud.length),
    quiet: short[Math.floor(short.length * 0.1)]!,
    loudest: short.at(-1)!,
    wav: base64(toWav([left, right], OUT_RATE)),
  };
}

export async function scenes() {
  const out = [];
  for (const scene of SCENES) out.push(await hearScene(scene));
  return out;
}
