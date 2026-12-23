import { describe, expect, it } from 'vitest';
import { BOMB } from '../../src/sim/content/enemies';
import { PEAK } from '../../src/sound/loudness';
import { PATCHES, type SoundId } from '../../src/sound/patches';
import { ALL_SOUNDS, SOUNDS } from '../../src/sound/sounds';
import { SAMPLE_RATE, renderNow } from '../../src/sound/synth';
import { likeness, measure } from '../../tools/sound/analysis';

const made = new Map(ALL_SOUNDS.map((id) => {
  const samples = renderNow(PATCHES[id], SOUNDS[id].level);
  return [id, { samples, ...measure(samples, SAMPLE_RATE) }] as const;
}));

/** Nobody may have to guess which of these they heard. */
const APART: readonly (readonly SoundId[])[] = [
  ['gun_rustbucket', 'gun_skitter', 'gun_mule', 'gun_longhorn', 'gun_nomad'],
  ['warn_lane', 'warn_bomb', 'low_health', 'gate_bad', 'car_hurt'],
  ['gate_good', 'gate_multiply', 'gate_bad', 'pick'],
  ['elite_in', 'boss_dead', 'horn', 'wrecked'],
  ['tesla', 'mortar', 'emp', 'nitro', 'saw'],
  ['hit_raider', 'hit_metal', 'hit_armor'],
];

describe('every sound', () => {
  it.each(ALL_SOUNDS)('%s is as loud as the table says, clean, and heard on a phone', (id) => {
    const { samples, loudness, onPhone, peak, offset, seconds } = made.get(id)!;
    expect(samples.every(Number.isFinite)).toBe(true);
    expect(loudness).toBeCloseTo(SOUNDS[id].level, 0);
    expect(peak).toBeLessThanOrEqual(PEAK + 1e-6);
    expect(Math.abs(offset)).toBeLessThan(0.002);
    expect(onPhone).toBeGreaterThan(loudness - 8);
    expect(seconds).toBeGreaterThan(0.02);
    expect(seconds).toBeLessThan(3.2);
    // Starts and ends without a click.
    expect(Math.abs(samples[0]!)).toBeLessThan(0.01);
    expect(Math.abs(samples.at(-1)!)).toBeLessThan(0.001);
  });

  it('is easy to tell from those it matters to tell it from', () => {
    for (const group of APART) {
      group.forEach((a, i) => group.slice(i + 1).forEach((b) => expect(likeness(made.get(a)!, made.get(b)!), `${a} and ${b}`).toBeLessThan(0.85)));
    }
  });

  it('is quieter the more often it plays', () => {
    for (const id of ALL_SOUNDS) if (SOUNDS[id].priority === 0) expect(SOUNDS[id].level, id).toBeLessThanOrEqual(-28);
    for (const id of ALL_SOUNDS) if (SOUNDS[id].duck !== undefined) expect(SOUNDS[id].priority, id).toBe(3);
  });

  it('is always made the same, and all of them stay small', () => {
    expect(renderNow(PATCHES.crash, -20)).toEqual(made.get('crash')!.samples);
    const seconds = [...made.values()].reduce((sum, sound) => sum + sound.seconds, 0);
    expect(seconds * SAMPLE_RATE * 4).toBeLessThan(4.5e6);
  });

  it('a bomb whistles until it lands', () => {
    expect(made.get('warn_bomb')!.seconds * 1000).toBeCloseTo(BOMB.flightMs, -1);
  });
});
