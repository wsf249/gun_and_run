/** Highest sample of any single sound; the limiter takes care of many at once. */
export const PEAK = 0.89;
/** About as long as an ear adds up what it hears. */
const WINDOW_S = 0.2;

/** Two filters in a row that hear like people do: less bass, a little more treble (ITU-R BS.1770). */
export class Weighting {
  private readonly shelf: readonly number[];
  private readonly pass: readonly number[];

  constructor(readonly sampleRate: number) {
    const angle = (hz: number): number => Math.tan((Math.PI * hz) / sampleRate);
    {
      const [k, high, q] = [angle(1681.974), 10 ** (3.99984 / 20), 0.7071752];
      const mid = high ** 0.4996668;
      const a0 = 1 + k / q + k * k;
      this.shelf = [(high + (mid * k) / q + k * k) / a0, (2 * (k * k - high)) / a0, (high - (mid * k) / q + k * k) / a0, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0];
    }
    const [k, q] = [angle(38.13547), 0.5003270];
    const a0 = 1 + k / q + k * k;
    this.pass = [1, -2, 1, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0];
  }

  /** Calls back with each sample as heard. */
  each(samples: ArrayLike<number>, hear: (value: number, index: number) => void): void {
    const [b0, b1, b2, a1, a2] = this.shelf as [number, number, number, number, number];
    const [c0, c1, c2, d1, d2] = this.pass as [number, number, number, number, number];
    let [s1, s2, p1, p2] = [0, 0, 0, 0];
    for (let i = 0; i < samples.length; i++) {
      const x = samples[i]!;
      const y = b0 * x + s1;
      s1 = b1 * x - a1 * y + s2;
      s2 = b2 * x - a2 * y;
      const z = c0 * y + p1;
      p1 = c1 * y - d1 * z + p2;
      p2 = c2 * y - d2 * z;
      hear(z, i);
    }
  }
}

/**
 * How loud a sound seems at its loudest moment, in dB below full scale. Sounds shorter than the
 * window come out quieter, as they do to the ear.
 */
export function loudnessOf(samples: ArrayLike<number>, weighting: Weighting): number {
  const window = Math.round(WINDOW_S * weighting.sampleRate);
  const energy = new Float32Array(samples.length);
  let [sum, most] = [0, 0];
  weighting.each(samples, (value, i) => {
    energy[i] = value * value;
    sum += energy[i]! - (i >= window ? energy[i - window]! : 0);
    most = Math.max(most, sum);
  });
  return 10 * Math.log10(Math.max(1e-12, most / window));
}

export function peakOf(samples: ArrayLike<number>): number {
  let most = 1e-9;
  for (let i = 0; i < samples.length; i++) most = Math.max(most, Math.abs(samples[i]!));
  return most;
}
