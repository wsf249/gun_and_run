import type { Layer, Patch } from './synth';

/**
 * How every sound is made. Anything with a tune is in C major or its minor, so that sounds which
 * happen to meet don't clash. A phone's speaker gives nothing below about 350 Hz, so even the
 * heaviest blow has something to say above that.
 */
const [A4, C5, E5, G5, C6] = [440, 523.25, 659.25, 783.99, 1046.5];

const thump = (from: number, to: number, decay: number, gain = 1): Layer => ({ wave: 'sine', freq: [from, to], decay, gain });
const hiss = (kind: 'low' | 'high' | 'band', freq: number | readonly [number, number], decay: number, gain = 1, more: Partial<Layer> & { readonly q?: number } = {}): Layer => {
  const { q = 0.8, ...rest } = more;
  return { wave: 'noise', filter: { kind, freq, q }, decay, gain, ...rest };
};
/** A struck piece of metal: the odder the ratio, the less it sounds like a bell. */
const clang = (freq: number, decay: number, gain = 1, ratio = 2.76, index = 3): Layer => ({ wave: 'sine', freq, fm: { ratio, index, fade: decay * 0.4 }, decay, gain });
/** Broken bits coming down. */
const rubble = (freq: number, decay: number, gain = 1, at = 0.05): Layer => ({ wave: 'noise', pops: 70, filter: { kind: 'band', freq, q: 1.2 }, at, decay, gain: gain * 3 });
const brass = (freq: number, at: number, hold: number, decay: number, gain = 1): Layer => ({
  wave: 'saw', freq, at, attack: 0.025, hold, decay, gain, filter: { kind: 'low', freq: [2600, 1100], q: 0.9 }, wobble: { hz: 5.5, pitch: 0.006 },
});

export const PATCHES = {
  // Guns: short and soft, since they never stop.
  gun_rustbucket: { layers: [{ wave: 'square', freq: [430, 170], decay: 0.055, gain: 0.5, filter: { kind: 'low', freq: 1500 } }, hiss('band', [2100, 900], 0.05, 0.9), thump(210, 90, 0.07, 0.7)] },
  gun_skitter: { layers: [hiss('low', [4200, 500], 0.17), hiss('high', 2600, 0.03, 0.5), thump(260, 60, 0.13, 0.9)], drive: 1.4 },
  gun_mule: { layers: [hiss('band', [420, 2600], 0.34, 1.6, { attack: 0.07, hold: 0.05, q: 1.3 }), hiss('low', 900, 0.05, 0.7), thump(250, 70, 0.12, 0.6)] },
  gun_longhorn: { layers: [{ wave: 'saw', freq: [330, 240], decay: 0.032, gain: 0.7, filter: { kind: 'band', freq: 1500, q: 1 } }, hiss('band', 3600, 0.02, 0.6)] },
  gun_nomad: { layers: [{ wave: 'sine', freq: [2900, 240], decay: 0.2, gain: 0.7, fm: { ratio: 1.5, index: 2, fade: 0.06 } }, hiss('high', 3000, 0.04, 0.5), { wave: 'triangle', freq: [900, 420], at: 0.03, decay: 0.3, gain: 0.25 }] },
  squad: { layers: [hiss('band', [2900, 1800], 0.026, 1, { q: 1.4 }), { wave: 'triangle', freq: [700, 420], decay: 0.02, gain: 0.35 }] },

  // What they hit.
  hit_raider: { layers: [hiss('low', [1500, 500], 0.045), thump(330, 150, 0.05, 0.5)] },
  hit_metal: { layers: [clang(620, 0.07, 0.8, 1.83, 2.4), hiss('band', 2400, 0.03, 0.6)] },
  hit_armor: { layers: [clang(1730, 0.22, 0.8, 2.76, 1.6), clang(2590, 0.13, 0.35, 1.41, 1), hiss('high', 4200, 0.02, 0.5)] },
  hit_crate: { layers: [{ wave: 'triangle', freq: [440, 330], decay: 0.05, gain: 0.9 }, hiss('band', 1050, 0.035, 1, { q: 2 })] },
  saw: { layers: [{ wave: 'saw', freq: [1250, 900], decay: 0.12, gain: 0.5, filter: { kind: 'band', freq: 2700, q: 1.5 }, wobble: { hz: 60, volume: 0.6 } }, hiss('high', 4000, 0.09, 0.4)] },

  // Things coming apart.
  pack_beaten: { layers: [hiss('band', [500, 1900], 0.13, 0.8, { attack: 0.02 }), thump(400, 130, 0.13, 0.8), { wave: 'triangle', freq: A4, notes: [1, 1.498], noteS: 0.06, decay: 0.16, gain: 0.5 }] },
  boom_small: { layers: [hiss('low', [3000, 260], 0.36), hiss('band', [1500, 650], 0.26, 0.8), thump(170, 45, 0.28, 0.6), rubble(1700, 0.32, 0.45)], drive: 1.6 },
  boom_big: { layers: [hiss('low', [3800, 160], 0.95), hiss('band', [1500, 600], 0.7, 1.1), thump(130, 30, 0.7, 0.9), rubble(1500, 0.9, 0.5, 0.12), hiss('high', 2500, 0.05, 0.6)], drive: 2.2 },
  crash: { layers: [hiss('band', [1900, 500], 0.2, 1.1), clang(310, 0.24, 0.7, 1.73, 5), clang(870, 0.16, 0.35, 2.31, 3), thump(180, 60, 0.18)], drive: 1.6 },

  // Gates and soldiers.
  gate_tick: { layers: [{ wave: 'triangle', freq: C5, decay: 0.06, gain: 0.9 }, { wave: 'sine', freq: C5 * 3, decay: 0.03, gain: 0.25 }] },
  gate_good: { layers: [{ wave: 'triangle', freq: C5, notes: [1, 1.26, 1.498], noteS: 0.055, hold: 0.1, decay: 0.3 }, { wave: 'sine', freq: C6, notes: [1, 1.26, 1.498], noteS: 0.055, hold: 0.1, decay: 0.2, gain: 0.35 }, hiss('band', [700, 3200], 0.16, 0.35, { attack: 0.04 })] },
  gate_multiply: { layers: [
    { wave: 'square', freq: C5, notes: [1, 1.26, 1.498, 2, 2.52, 3], noteS: 0.06, hold: 0.34, decay: 0.55, gain: 0.42, filter: { kind: 'low', freq: 3600 } },
    { wave: 'triangle', freq: C5 / 2, notes: [1, 1.26, 1.498, 2], noteS: 0.06, hold: 0.3, decay: 0.5, gain: 0.8 },
    { wave: 'sine', freq: C6 * 2, notes: [1, 1.498], noteS: 0.07, at: 0.33, decay: 0.5, gain: 0.3 }, thump(260, 70, 0.22, 0.9), hiss('band', [500, 5200], 0.35, 0.4, { attack: 0.2 }),
  ], echo: { afterS: 0.13, gain: 0.28 } },
  gate_bad: { layers: [{ wave: 'saw', freq: [330, 150], hold: 0.08, decay: 0.3, gain: 0.7, filter: { kind: 'low', freq: [1900, 500] } }, { wave: 'saw', freq: [350, 158], hold: 0.08, decay: 0.3, gain: 0.7, filter: { kind: 'low', freq: [1900, 500] } }, thump(170, 60, 0.18, 0.8)] },
  chime: { layers: [clang(G5, 0.28, 0.8, 2, 0.8), { ...clang(C6 * 1.26, 0.42, 0.8, 2, 0.8), at: 0.075 }] },
  join: { layers: [{ wave: 'triangle', freq: [A4, A4 * 1.06], decay: 0.075 }, hiss('band', 1500, 0.025, 0.4)] },
  fall: { layers: [{ wave: 'triangle', freq: [520, 210], decay: 0.12, gain: 0.8 }, hiss('low', [1200, 400], 0.09, 0.9)] },
  overdrive: { layers: [{ wave: 'saw', freq: [150, 620], attack: 0.05, hold: 0.22, decay: 0.3, gain: 0.7, filter: { kind: 'low', freq: [700, 4200], q: 1.6 }, wobble: { hz: 26, volume: 0.35 } }, hiss('band', [500, 4200], 0.35, 0.6, { attack: 0.25 }), { wave: 'triangle', freq: C5, notes: [1, 1.498, 2], noteS: 0.07, at: 0.26, decay: 0.35, gain: 0.5 }] },

  // Crates and cards.
  crate_crack: { layers: [hiss('band', 1900, 0.05, 1.2, { q: 1.4 }), { wave: 'triangle', freq: [360, 220], decay: 0.09 }, rubble(2600, 0.14, 0.6, 0.02)] },
  crate_break: { layers: [hiss('band', [2300, 700], 0.22, 1.1), thump(230, 60, 0.22), rubble(1900, 0.4, 0.5), clang(C6, 0.7, 0.35, 2, 1.2), { ...clang(G5 * 2, 0.7, 0.3, 2, 1), at: 0.07 }, { ...clang(C6 * 2, 0.6, 0.24, 2, 1), at: 0.14 }], drive: 1.3 },
  pick: { layers: [{ wave: 'sine', freq: E5, notes: [1, 1.335, 2], noteS: 0.06, hold: 0.14, decay: 0.5, fm: { ratio: 2, index: 1.6, fade: 0.2 } }, { wave: 'triangle', freq: E5 / 2, hold: 0.1, decay: 0.35, gain: 0.7 }, hiss('band', [900, 5000], 0.2, 0.3, { attack: 0.08 })], echo: { afterS: 0.1, gain: 0.25 } },
  reroll: { layers: [0, 0.055, 0.11, 0.165].map((at, i): Layer => hiss('band', 1500 + i * 420, 0.045, 1, { at, q: 1.6 })) },

  // Look out. Short and piercing, and nothing else sounds like these.
  warn_lane: { layers: [0, 0.17].map((at): Layer => ({ wave: 'square', freq: 932, at, attack: 0.004, hold: 0.075, decay: 0.05, gain: 0.8, filter: { kind: 'band', freq: 1500, q: 0.6 } })) },
  /** Falls for exactly as long as a bomb does. */
  warn_bomb: { layers: [{ wave: 'sine', freq: [2050, 620], attack: 0.12, hold: 1.1, decay: 0.13, wobble: { hz: 7, pitch: 0.012 } }, { wave: 'triangle', freq: [2050, 620], attack: 0.5, hold: 0.72, decay: 0.13, gain: 0.35 }] },
  rush: { layers: [hiss('band', [620, 2000], 0.42, 1.3, { attack: 0.1, q: 0.9 }), { wave: 'saw', freq: [105, 230], attack: 0.05, hold: 0.12, decay: 0.34, gain: 0.8, filter: { kind: 'band', freq: [700, 1700], q: 0.7 }, wobble: { hz: 31, volume: 0.4 } }], drive: 1.4 },
  enemy_shot: { layers: [{ wave: 'square', freq: [310, 120], decay: 0.075, gain: 0.6, filter: { kind: 'low', freq: 1100 } }, hiss('band', 800, 0.06, 0.8)] },
  drum: { layers: [thump(190, 88, 0.24, 0.7), { wave: 'triangle', freq: [560, 330], decay: 0.17, gain: 1 }, hiss('band', 1000, 0.05, 1.2)], drive: 1.5 },

  // Elites and the last boss.
  elite_in: { layers: [
    { wave: 'saw', freq: [58, 116], attack: 0.3, hold: 0.55, decay: 0.7, gain: 0.8, filter: { kind: 'low', freq: [500, 2600], q: 1.2 }, wobble: { hz: 23, volume: 0.5 } },
    brass(A4 / 2, 0.12, 0.2, 0.25, 0.7), brass(A4 / 2, 0.52, 0.55, 0.45, 0.7), brass(A4 / 2 * 1.189, 0.52, 0.55, 0.45, 0.6), brass(A4, 0.52, 0.55, 0.45, 0.4), hiss('low', 500, 1.1, 0.3, { attack: 0.4 }),
  ], drive: 1.5 },
  overlord_in: { layers: [
    { wave: 'saw', freq: [36, 73], attack: 0.5, hold: 1.2, decay: 1.1, gain: 0.9, filter: { kind: 'low', freq: [260, 1500], q: 1.6 }, wobble: { hz: 17, volume: 0.55 } },
    brass(A4 / 4, 0.15, 0.45, 0.4, 0.9), brass(A4 / 4 * 1.335, 0.85, 0.35, 0.35, 0.9), brass(A4 / 4 * 1.414, 1.4, 0.75, 0.8), brass(A4 / 2, 1.4, 0.75, 0.8, 0.8), brass(A4 / 2 * 1.414, 1.4, 0.75, 0.8, 0.6), brass(A4, 1.4, 0.75, 0.8, 0.45), { ...thump(120, 32, 0.7, 1.3), at: 1.4 }, hiss('low', [300, 1100], 1.2, 0.35, { attack: 1.3 }),
  ], drive: 1.7 },
  boss_dead: { layers: [hiss('low', [4200, 130], 1.3), thump(120, 26, 1, 1.3), rubble(1300, 1.3, 0.6, 0.2), { ...hiss('low', [2600, 200], 0.6, 0.7), at: 0.2 }, brass(C5 / 2, 0.42, 0.12, 0.3, 0.55), brass(G5 / 2, 0.6, 0.5, 0.6, 0.55), brass(C5, 0.6, 0.5, 0.6, 0.5)], drive: 1.8 },
  overlord_dead: { layers: [
    hiss('low', [5000, 90], 2.4), thump(110, 22, 1.7, 1.4), rubble(1200, 2.4, 0.6, 0.3), ...[0.22, 0.5, 0.74].map((at): Layer => ({ ...hiss('low', [3000, 200], 0.6, 0.8), at })),
    ...[C5 / 2, E5 / 2, G5 / 2, C5].map((freq, i) => brass(freq, 1 + i * 0.14, 1.1 - i * 0.14, 0.9, 0.5)),
  ], drive: 1.9 },
  horn: { layers: [brass(C5 / 2, 0, 0.14, 0.12), brass(C5 / 2, 0.2, 0.08, 0.1), brass(G5 / 2, 0.34, 0.42, 0.4), brass(C5, 0.34, 0.42, 0.4, 0.7), hiss('band', 1800, 0.5, 0.15, { at: 0.34, attack: 0.05 })], drive: 1.3 },
  barricade: { layers: [hiss('band', [1700, 600], 0.16, 1.1), { wave: 'triangle', freq: [330, 262], decay: 0.26, gain: 1.1 }, clang(C5, 0.2, 0.5, 2, 2), thump(160, 60, 0.14), rubble(2100, 0.22, 0.5, 0.03)], drive: 1.4 },

  // The car.
  car_hurt: { layers: [hiss('low', [1900, 380], 0.16, 1.1), clang(210, 0.2, 0.9, 1.41, 4), thump(140, 50, 0.16)], drive: 2 },
  block: { layers: [clang(494, 0.34, 0.9, 1.5, 2.2), clang(988, 0.26, 0.5, 2, 1.4), hiss('high', 3000, 0.04, 0.7), thump(200, 90, 0.1, 0.6)] },
  low_health: { layers: [0, 0.2, 0.4].map((at): Layer => ({ wave: 'triangle', freq: [587, 440], at, attack: 0.005, hold: 0.06, decay: 0.09 })) },
  wrecked: { layers: [hiss('low', [4500, 110], 1.4), hiss('band', [1700, 500], 1, 0.8), thump(130, 24, 1), clang(196, 0.8, 0.5, 1.73, 6), rubble(1500, 1.4, 0.6, 0.15), { wave: 'saw', freq: [240, 48], at: 0.12, hold: 0.3, decay: 0.8, gain: 0.5, filter: { kind: 'low', freq: [1600, 300] } }], drive: 2.2 },

  // Endings and menus.
  win: { layers: [
    brass(C5, 0, 0.09, 0.1), brass(C5, 0.15, 0.05, 0.08), brass(C5, 0.27, 0.05, 0.08), brass(E5, 0.39, 0.16, 0.15), brass(G5 / 2, 0.39, 0.16, 0.15, 0.7), brass(G5, 0.62, 0.6, 0.7), brass(C5, 0.62, 0.6, 0.7, 0.8), brass(C6, 0.62, 0.6, 0.7, 0.6), { ...clang(C6 * 2, 0.9, 0.3, 2, 1), at: 0.62 }, { ...thump(150, 60, 0.35, 0.8), at: 0.62 },
  ], echo: { afterS: 0.14, gain: 0.2 } },
  loss: { layers: [[A4, 0, 0.12], [G5 / 2, 0.24, 0.12], [E5 / 2, 0.48, 0.42]].map(([freq, at, hold]): Layer => ({ wave: 'saw', freq: freq!, at: at!, attack: 0.03, hold: hold!, decay: 0.45, filter: { kind: 'band', freq: [1300, 700], q: 0.6 }, wobble: { hz: 5, pitch: 0.008 } })), echo: { afterS: 0.17, gain: 0.25 } },
  unlock: { layers: [hiss('band', [300, 5200], 0.12, 0.6, { attack: 0.34 }), ...[C5, E5, G5, C6].map((freq, i): Layer => ({ ...clang(freq, 1.1 - i * 0.1, 0.7, 2, 1.4), at: 0.34 + i * 0.05 })), { ...thump(200, 70, 0.25, 0.8), at: 0.34 }], echo: { afterS: 0.12, gain: 0.3 } },
  scrap: { layers: [clang(1960, 0.07, 1, 1.5, 1), clang(2940, 0.05, 0.4, 1.41, 0.8)] },
  purchase: { layers: [clang(1318, 0.16, 0.8, 1.5, 1.2), { ...clang(1976, 0.36, 0.9, 1.5, 1.2), at: 0.07 }, hiss('band', [1200, 600], 0.09, 0.9), thump(260, 120, 0.08, 0.6)] },
  tap: { layers: [{ wave: 'triangle', freq: [620, 400], decay: 0.045 }, hiss('band', 2300, 0.015, 0.7)] },
  denied: { layers: [0, 0.1].map((at): Layer => ({ wave: 'square', freq: [247, 233], at, hold: 0.035, decay: 0.06, gain: 0.8, filter: { kind: 'band', freq: 1100, q: 0.5 } })) },
  /** The doors meet 130 ms after the tap. */
  doors: { layers: [hiss('band', [350, 1300], 0.03, 0.55, { attack: 0.1 }), { ...hiss('low', [1900, 300], 0.13, 1.2), at: 0.125 }, { ...clang(180, 0.24, 0.9, 1.73, 4), at: 0.125 }, { ...thump(150, 55, 0.16), at: 0.125 }], drive: 1.4 },
  radio: { layers: [hiss('band', 1900, 0.05, 0.9, { hold: 0.03, q: 1.8 }), { wave: 'sine', freq: 1245, at: 0.09, hold: 0.045, decay: 0.03, gain: 0.7 }, hiss('band', 2300, 0.03, 0.6, { at: 0.16, q: 2 })] },

  // Powers you should know by ear.
  tesla: { layers: [{ wave: 'noise', pops: 420, filter: { kind: 'band', freq: 3300, q: 0.7 }, hold: 0.05, decay: 0.17, gain: 1.8 }, { wave: 'saw', freq: [1900, 260], decay: 0.13, gain: 0.45, wobble: { hz: 90, pitch: 0.35 }, filter: { kind: 'high', freq: 700 } }] },
  mortar: { layers: [thump(420, 130, 0.13, 1.1), hiss('band', [900, 420], 0.1, 0.9, { q: 1.6 }), { wave: 'triangle', freq: [300, 900], at: 0.05, attack: 0.03, decay: 0.2, gain: 0.25 }] },
  emp: { layers: [{ wave: 'sine', freq: [1400, 90], hold: 0.12, decay: 0.55, wobble: { hz: 38, pitch: 0.1 } }, { wave: 'triangle', freq: [700, 180], hold: 0.1, decay: 0.45, gain: 0.7, wobble: { hz: 19, volume: 0.6 } }, hiss('band', [5000, 500], 0.4, 0.4)] },
  nitro: { layers: [hiss('band', [600, 1700], 0.55, 1, { attack: 0.06, hold: 0.45, q: 0.7 }), hiss('low', 420, 0.5, 0.9, { attack: 0.03, hold: 0.4 }), { wave: 'saw', freq: [110, 240], attack: 0.05, hold: 0.4, decay: 0.45, gain: 0.45, filter: { kind: 'low', freq: 1500 } }], drive: 1.5 },
} as const satisfies Record<string, Patch>;

export type SoundId = keyof typeof PATCHES;
