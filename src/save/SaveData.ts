import { isCarId, type CarId } from '../sim/content/cars';
import {
  CAR_TRACKS,
  NO_CAR_LEVELS,
  NO_SHARED_LEVELS,
  SHARED_TRACKS,
  UPGRADE_LEVELS,
  type CarTrack,
  type Levels,
  type SharedTrack,
  type TrackId,
} from '../sim/content/upgrades';
import { LAST_STAGE, STARTER_CAR, unlockedBefore } from '../sim/modes/campaign';
import type { ModeId } from '../sim/modes/types';

export const SAVE_VERSION = 1;

export interface Settings {
  /** 0 to 1. */
  readonly sound: number;
  readonly music: number;
  readonly shake: boolean;
  /** Lightning, glows and anything else that lights up at once. */
  readonly flashes: boolean;
  readonly damageNumbers: boolean;
  /** Lines from the radio. */
  readonly chatter: boolean;
  readonly leftHanded: boolean;
  readonly vibration: boolean;
}

export interface Bests {
  /** Points. */
  readonly sprint: number;
  /** Metres. */
  readonly endless: number;
  /** Fastest win of each stage in ms, by stage number. */
  readonly stageMs: Readonly<Partial<Record<number, number>>>;
  /** How close the next stage has come to being beaten, 0–1. */
  readonly closest: number;
}

/** Everything a player owns. Cars, powers and modes follow from `cleared` alone. */
export interface SaveData {
  readonly version: typeof SAVE_VERSION;
  readonly scrap: number;
  /** Stages beaten; they open one after another. */
  readonly cleared: number;
  /** What the garage shows. */
  readonly car: CarId;
  readonly mode: ModeId;
  /** False until a first run has ended; the game opens straight into stage 1 until then. */
  readonly started: boolean;
  readonly carLevels: Readonly<Partial<Record<CarId, Levels<CarTrack>>>>;
  readonly sharedLevels: Levels<SharedTrack>;
  readonly bests: Bests;
  readonly settings: Settings;
  /** Scrap given for a save of the first version of the game, until the garage has explained it. */
  readonly giftToExplain: number;
}

export const DEFAULT_SETTINGS: Settings = {
  sound: 0.8,
  music: 0.6,
  shake: true,
  flashes: true,
  damageNumbers: true,
  chatter: true,
  leftHanded: false,
  vibration: true,
};

export const NEW_SAVE: SaveData = {
  version: SAVE_VERSION,
  scrap: 0,
  cleared: 0,
  car: STARTER_CAR,
  mode: 'campaign',
  started: false,
  carLevels: {},
  sharedLevels: NO_SHARED_LEVELS,
  bests: { sprint: 0, endless: 0, stageMs: {}, closest: 0 },
  settings: DEFAULT_SETTINGS,
  giftToExplain: 0,
};

/** Far above anything a player can reach, so a damaged save can't lock a best forever. */
export const MOST_SCRAP = 9_999_999;
const MOST_POINTS = 999_999;
const MOST_MS = 60 * 60_000;

type Raw = Readonly<Record<string, unknown>>;

const asRaw = (value: unknown): Raw => (typeof value === 'object' && value !== null ? (value as Raw) : {});

function whole(value: unknown, max: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;
}

function share(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
}

const yes = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback);

function levels<T extends TrackId>(value: unknown, tracks: readonly T[], none: Levels<T>): Levels<T> {
  const raw = asRaw(value);
  const out: Record<T, number> = { ...none };
  for (const track of tracks) out[track] = whole(raw[track], UPGRADE_LEVELS);
  return out;
}

/** Reads whatever was stored. Anything missing or damaged falls back to a fresh save, field by field. */
export function readSave(stored: unknown): SaveData {
  const raw = asRaw(stored);
  const cleared = whole(raw.cleared, LAST_STAGE);
  const { cars, modes } = unlockedBefore(cleared + 1);
  const carLevels: Partial<Record<CarId, Levels<CarTrack>>> = {};
  for (const [id, value] of Object.entries(asRaw(raw.carLevels))) {
    if (isCarId(id)) carLevels[id] = levels(value, CAR_TRACKS, NO_CAR_LEVELS);
  }
  const bests = asRaw(raw.bests);
  const stageMs: Partial<Record<number, number>> = {};
  for (let stage = 1; stage <= cleared; stage++) {
    const ms = whole(asRaw(bests.stageMs)[stage], MOST_MS);
    if (ms > 0) stageMs[stage] = ms;
  }
  const settings = asRaw(raw.settings);
  const { sound, music, shake, flashes, damageNumbers, chatter, leftHanded, vibration } = DEFAULT_SETTINGS;
  return {
    version: SAVE_VERSION,
    scrap: whole(raw.scrap, MOST_SCRAP),
    cleared,
    car: cars.find((id) => id === raw.car) ?? STARTER_CAR,
    mode: modes.find((id) => id === raw.mode) ?? 'campaign',
    started: yes(raw.started, false) || cleared > 0,
    carLevels,
    sharedLevels: levels(raw.sharedLevels, SHARED_TRACKS, NO_SHARED_LEVELS),
    bests: {
      sprint: whole(bests.sprint, MOST_POINTS),
      endless: whole(bests.endless, MOST_POINTS),
      stageMs,
      closest: share(bests.closest, 0),
    },
    settings: {
      sound: share(settings.sound, sound),
      music: share(settings.music, music),
      shake: yes(settings.shake, shake),
      flashes: yes(settings.flashes, flashes),
      damageNumbers: yes(settings.damageNumbers, damageNumbers),
      chatter: yes(settings.chatter, chatter),
      leftHanded: yes(settings.leftHanded, leftHanded),
      vibration: yes(settings.vibration, vibration),
    },
    giftToExplain: whole(raw.giftToExplain, MOST_SCRAP),
  };
}
