import type { SoundId } from './patches';

/** Which volume a sound goes through. Action makes room for anything big; menus ignore the run. */
export type Bus = 'action' | 'moments' | 'menu';

export interface SoundDefinition {
  /** Loudness in dB, see `loudnessOf`. The more often it plays, the quieter. */
  readonly level: number;
  readonly bus: Bus;
  /** 0 to 3. When all voices are taken, a sound may only cut off others up to its own. */
  readonly priority: number;
  /** How many of it may play at once; one more cuts off the oldest. */
  readonly voices: number;
  /** Not again sooner than this. */
  readonly gapMs: number;
  /** Pitch differs by up to this share each time, so that repeats don't sound stamped out. */
  readonly spread: number;
  /** Pushes the action down by this many dB for this long. */
  readonly duck?: { readonly by: number; readonly ms: number };
}

const sound = (bus: Bus, priority: number) =>
  (level: number, voices: number, gapMs: number, spread = 0, duck?: readonly [by: number, ms: number]): SoundDefinition => ({
    level, bus, priority, voices, gapMs, spread, ...(duck === undefined ? {} : { duck: { by: duck[0], ms: duck[1] } }),
  });
const patter = sound('action', 0);
const action = sound('action', 1);
const moment = sound('moments', 2);
const vital = sound('moments', 3);
const menu = sound('menu', 3);

/** Louder means rarer or more important. Listen on `?gallery=sound`; check with `npm run sound`. */
export const SOUNDS: Readonly<Record<SoundId, SoundDefinition>> = {
  tap: menu(-27, 2, 30, 0.03),
  gun_rustbucket: patter(-33, 3, 50, 0.05),
  squad: patter(-38, 2, 70, 0.1),
  hit_raider: patter(-36, 3, 45, 0.12),
  gate_tick: action(-29, 3, 40),
  gate_good: moment(-20, 2, 80),
  gate_bad: moment(-20, 2, 80),
  gate_multiply: vital(-16, 1, 200, 0, [7, 550]),
  join: moment(-27, 5, 25),
  fall: action(-28, 3, 70, 0.08),
  pack_beaten: action(-24, 3, 60, 0.05),
  hit_crate: patter(-34, 2, 60, 0.08),
  crate_crack: action(-23, 2, 60, 0.05),
  crate_break: vital(-17, 2, 100, 0, [7, 450]),
  pick: menu(-20, 1, 100),
  boom_small: action(-23, 4, 55, 0.12),
  hit_metal: patter(-36, 3, 50, 0.1),
  crash: moment(-20, 2, 90, 0.08),
  car_hurt: moment(-20, 2, 260, 0.06),
  warn_lane: vital(-19, 2, 150),
  warn_bomb: vital(-24, 3, 90),
  rush: moment(-21, 2, 120, 0.06),
  radio: moment(-28, 1, 300),
  doors: menu(-23, 1, 200),
  elite_in: vital(-16, 1, 500, 0, [8, 900]),
  boom_big: vital(-15, 2, 120, 0.05, [6, 500]),
  boss_dead: vital(-14, 1, 500, 0, [9, 1100]),
  win: menu(-17, 1, 500),
  wrecked: vital(-14, 1, 500, 0, [12, 1200]),
  loss: menu(-20, 1, 500),
  low_health: vital(-20, 1, 1000),
  overdrive: moment(-20, 1, 300),
  unlock: menu(-17, 1, 200),
  scrap: menu(-31, 3, 35),
  purchase: menu(-21, 2, 60),
  denied: menu(-24, 1, 120),
  reroll: menu(-24, 1, 120),
  horn: vital(-17, 1, 500, 0, [6, 600]),
  barricade: vital(-18, 3, 120),
  chime: moment(-25, 2, 90),
  hit_armor: action(-32, 2, 80, 0.07),
  block: moment(-21, 2, 90, 0.04),
  enemy_shot: action(-29, 3, 60, 0.08),
  drum: action(-24, 2, 200, 0.02),
  gun_skitter: patter(-29, 2, 150, 0.05),
  gun_mule: patter(-28, 2, 200, 0.05),
  gun_longhorn: patter(-37, 3, 40, 0.05),
  gun_nomad: patter(-28, 3, 90, 0.04),
  saw: patter(-34, 2, 110, 0.12),
  tesla: action(-25, 2, 90, 0.08),
  mortar: action(-27, 2, 90, 0.08),
  emp: moment(-22, 1, 250),
  nitro: moment(-22, 1, 300, 0.03),
  overlord_in: vital(-15, 1, 500, 0, [9, 2400]),
  overlord_dead: vital(-13, 1, 500, 0, [12, 2600]),
};

/** In the order they are made at the start: what a first minute needs comes first. */
export const ALL_SOUNDS = Object.keys(SOUNDS) as readonly SoundId[];
