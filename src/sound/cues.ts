import { ROAD_HALF_WIDTH } from '../sim/geometry';
import type { RunEvent } from '../sim/run/events';
import { isGoodGate, type GateValue } from '../sim/run/gateMath';
import type { Play } from './Mixer';
import type { SoundId } from './patches';

type EventOf<T extends RunEvent['type']> = Extract<RunEvent, { type: T }>;
/** What an event sounds like; null for one that stays silent. */
type Cues = { readonly [T in RunEvent['type']]: ((event: EventOf<T>) => readonly Play[]) | null };

/** Steps of a scale without wrong notes, as pitches: C D E G A and on into the next octave. */
const SCALE = [1, 1.122, 1.26, 1.498, 1.682] as const;
/** The note `step` places up the scale. */
export function noteAt(step: number): number {
  const at = Math.max(0, Math.round(step));
  return SCALE[at % SCALE.length]! * 2 ** Math.floor(at / SCALE.length);
}

/** Left and right are heard but never far apart: most phones have one speaker. */
const WIDTH = 0.55;
const panOf = (x: number): number => Math.max(-1, Math.min(1, x / ROAD_HALF_WIDTH)) * WIDTH;
const at = (x: number, sound: SoundId, more: Partial<Play> = {}): readonly Play[] => [{ sound, pan: panOf(x), ...more }];
const only = (sound: SoundId, more: Partial<Play> = {}): readonly Play[] => [{ sound, ...more }];

/** A charging gate climbs the scale with its number, and starts low when it is red. */
const chargePitch = ({ value }: { value: GateValue }): number => (value.op === 'add' ? noteAt((value.amount + 12) / 2.2) * 0.5 : 2);

const MOST_JOINING = 16;
const JOIN_EVERY_MS = 55;
const LONGEST_ROLL_MS = 620;

/** How long the number at the car takes to roll up; the sound of it takes just as long. */
export function rollMs(joined: number): number {
  return Math.min(LONGEST_ROLL_MS, Math.max(1, Math.min(MOST_JOINING, joined)) * JOIN_EVERY_MS);
}

/** One blip for each few who join, higher and higher: the more there are, the further it climbs. */
function rollUp(joined: number, gain = 0): readonly Play[] {
  const blips = Math.min(MOST_JOINING, joined);
  const every = rollMs(joined) / Math.max(1, blips);
  return Array.from({ length: blips }, (_, i) => ({ sound: 'join', pitch: noteAt(i), delayMs: i * every, gain: gain - i * 0.4 }));
}

const HITS: Readonly<Record<EventOf<'damage'>['target'], SoundId | null>> = {
  pack: 'hit_raider', rammer: 'hit_metal', shieldTruck: 'hit_metal', bomber: 'hit_metal', chainCar: 'hit_metal', drumTruck: 'hit_metal', boss: 'hit_metal',
  hazard: 'hit_metal', barricade: 'hit_crate', crate: 'hit_crate',
  // Its charge ticks, and bombs only ever burst.
  gate: null, bomb: null,
};

/** Every event has a line here, so a new one can't be forgotten. */
const CUES: Cues = {
  damage: ({ target, source, x }) => {
    const sound = source === 'saw_blades' ? 'saw' : HITS[target];
    return sound === null ? [] : at(x, sound);
  },
  // `RunSounds` turns these into a steady patter.
  squadShot: null,
  packParted: null,
  gateCharged: (event) => (event.turnedGood ? only('chime') : only('gate_tick', { pitch: chargePitch(event) })),
  gatePassed: ({ value, x }) => {
    if (value.op === 'times') return only('gate_multiply', { pitch: value.factor > 2 ? 1.122 : value.factor < 2 ? 0.891 : 1 });
    if (value.op === 'add' && value.amount === 0) return only('gate_tick');
    return at(x, isGoodGate(value) ? 'gate_good' : 'gate_bad');
  },
  soldiersGained: ({ count, cause }) => (cause === 'gate' || cause === 'boost' ? rollUp(count) : rollUp(Math.min(2, count), -4)),
  // Gates and barricades have a sound of their own.
  soldiersLost: ({ cause, count, x }) => (cause === 'gate' || cause === 'barricade' ? [] : at(x, 'fall', { gain: Math.min(5, count * 0.7) })),
  overdrive: () => only('overdrive'),
  packBeaten: ({ size, x }) => at(x, 'pack_beaten', { pitch: size >= 25 ? 0.84 : size >= 12 ? 1 : 1.19, gain: Math.min(4, size / 10) }),
  packCrushed: ({ x }) => at(x, 'crash', { pitch: 1.15 }),
  warning: ({ x }) => at(x, 'warn_lane'),
  charging: ({ x }) => at(x, 'rush'),
  vehicleArrived: null,
  vehicleDestroyed: ({ x }) => at(x, 'boom_small', { pitch: 0.86, gain: 4 }),
  vehicleHit: ({ x }) => at(x, 'crash', { pitch: 0.9, gain: 2 }),
  deflected: ({ x }) => at(x, 'hit_armor'),
  plateBroken: ({ x }) => [...at(x, 'crash', { pitch: 1.2 }), ...at(x, 'hit_armor', { pitch: 0.6, gain: 8 })],
  chainSnapped: ({ left, right }) => at((left.x + right.x) / 2, 'block', { pitch: 1.4 }),
  drumBeat: ({ x }) => at(x, 'drum'),
  packLeapt: null,
  enemyShot: ({ x }) => at(x, 'enemy_shot'),
  bombThrown: ({ x }) => at(x, 'warn_bomb'),
  bombLanded: ({ x }) => at(x, 'boom_small', { gain: 2 }),
  bombShotDown: ({ x }) => at(x, 'boom_small', { pitch: 1.35, gain: -3 }),
  hazardHit: ({ what, x }) => at(x, what === 'mine' ? 'boom_small' : 'crash', { gain: 1 }),
  hazardDestroyed: ({ x }) => at(x, 'boom_small', { pitch: 1.1 }),
  bossEntered: ({ id }) => only(id === 'overlord' ? 'overlord_in' : 'elite_in'),
  bossExposed: ({ x }) => at(x, 'chime', { pitch: 1.26, gain: 3 }),
  bossSlammed: ({ x }) => at(x, 'crash', { pitch: 0.72, gain: 4 }),
  bossPartLost: ({ x }) => at(x, 'boom_big'),
  bossDying: () => only('boom_big', { pitch: 0.84 }),
  bossDefeated: ({ id }) => only(id === 'overlord' ? 'overlord_dead' : 'boss_dead'),
  crateCracked: ({ stage }) => only('crate_crack', { pitch: noteAt(stage - 1) }),
  crateBroken: () => only('crate_break'),
  crateCrashed: ({ x }) => at(x, 'crash'),
  // The crate, or the boss, has just said it.
  draftOpened: null,
  cardPicked: () => only('pick'),
  cardsRerolled: () => only('reroll'),
  carHit: () => only('car_hurt'),
  blocked: ({ x }) => at(x, 'block'),
  plateReady: () => only('chime', { pitch: 0.75, gain: -4 }),
  salvaged: null,
  closeCall: ({ level }) => only('chime', { pitch: noteAt(level - 1), gain: -2 }),
  closeCallsLost: null,
  teslaStrike: ({ points }) => at(points[0]?.x ?? 0, 'tesla'),
  empPulse: () => only('emp'),
  lanceStarted: () => only('nitro'),
  streak: null,
  sniperShot: ({ from }) => at(from.x, 'gun_nomad', { pitch: 1.35, gain: -5 }),
  ramHit: ({ x }) => at(x, 'crash', { pitch: 1.1 }),
  lobbed: ({ what, from }) => (what === 'split' ? [] : at(from.x, 'mortar', what === 'molotov' ? { pitch: 1.5, gain: -4 } : {})),
  explosion: ({ x, source }) => at(x, 'boom_small', source === 'car' ? { pitch: 1.2, gain: -5 } : { gain: -2 }),
  chargeStarted: () => only('horn'),
  barricadeBroken: ({ index, weak, x }) => [
    ...at(x, 'barricade', { pitch: noteAt(index * 0.8) * (weak ? 0.8 : 0.6), gain: weak ? 0 : 2 }),
    ...(weak ? only('chime', { pitch: noteAt(index * 0.8) * 0.8, gain: 2 }) : []),
  ],
  barricadeHeld: () => [...only('crash', { pitch: 0.75, gain: 3 }), ...only('boom_small', { gain: 4 })],
  // The last boss or barricade has said it all; the summary plays the tune.
  runEnded: ({ reason }) => (reason === 'wrecked' ? only('wrecked') : []),
};

/** A run event as sounds to play. */
export function cuesFor<T extends RunEvent['type']>(event: EventOf<T>): readonly Play[] {
  const make = CUES[event.type] as ((event: EventOf<T>) => readonly Play[]) | null;
  return make?.(event) ?? [];
}
