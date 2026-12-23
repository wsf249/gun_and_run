import { describe, expect, it } from 'vitest';
import { ALL_SOUNDS, SOUNDS } from '../../src/sound/sounds';
import { CUT_S, MOST_VOICES, STRIPS, Voices } from '../../src/sound/Voices';

describe('voices', () => {
  it('leaves out repeats that come too soon', () => {
    const voices = new Voices();
    expect(voices.admit('gun_rustbucket', 0, 0, 0.1)).not.toBeNull();
    expect(voices.admit('gun_rustbucket', 0.02, 0.02, 0.1)).toBeNull();
    expect(voices.admit('gun_rustbucket', 0.06, 0.06, 0.1)).not.toBeNull();
  });

  it('cuts off the oldest of a sound that is already playing as often as it may', () => {
    const voices = new Voices();
    const { voices: most } = SOUNDS.boom_small;
    const strips = Array.from({ length: most }, (_, i) => voices.admit('boom_small', i * 0.1, i * 0.1, 5)!);
    expect(strips.every(({ cut }) => cut === null)).toBe(true);
    const next = voices.admit('boom_small', 1, 1, 5)!;
    expect(next.cut).toBe(strips[0]!.strip);
    expect(next.strip).not.toBe(next.cut);
    expect(voices.countAt(1)).toBe(most);
  });

  it('never drops something important for something small', () => {
    const voices = new Voices();
    const big = ALL_SOUNDS.filter((id) => SOUNDS[id].priority >= 2).flatMap((id) => Array.from({ length: SOUNDS[id].voices }, () => id));
    for (let i = 0; voices.countAt(0) < MOST_VOICES; i++) voices.admit(big[i]!, 0, i, 9);
    expect(voices.admit('hit_raider', 0, 0, 0.1)).toBeNull();
    expect(voices.admit('warn_lane', 0, 200, 0.1)?.cut).not.toBeNull();
  });

  it('never gives out a strip that is still in use, whatever is asked of it', () => {
    const voices = new Voices();
    const busyUntil = new Array<number>(STRIPS).fill(0);
    for (let i = 0; i < 5000; i++) {
      const now = i * 0.004;
      const id = ALL_SOUNDS[(i * 7919) % ALL_SOUNDS.length]!;
      const place = voices.admit(id, now, now, 0.6);
      if (place === null) continue;
      expect(busyUntil[place.strip]).toBeLessThanOrEqual(now + 1e-9);
      busyUntil[place.strip] = now + 0.6;
      if (place.cut !== null) busyUntil[place.cut] = now + CUT_S;
      expect(voices.countAt(now)).toBeLessThanOrEqual(MOST_VOICES);
    }
  });

  it('silences what belongs to the run, also if it has yet to start', () => {
    const voices = new Voices();
    voices.admit('join', 0, 0.5, 0.1);
    voices.admit('tap', 0, 0, 0.1);
    expect(voices.drop(0, (id) => SOUNDS[id].bus !== 'menu')).toHaveLength(1);
    expect(voices.countAt(0)).toBe(1);
  });
});
