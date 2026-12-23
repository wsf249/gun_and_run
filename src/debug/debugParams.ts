import { isCharacterId } from '../game/characters/definitions';
import type { CharacterId } from '../game/characters/types';
import { MAX_POWER_LEVEL, isPowerId } from '../game/powers/definitions';
import type { PowerId } from '../game/powers/types';
import { isWeaponId } from '../game/weapons/definitions';
import type { WeaponId } from '../game/weapons/types';
import { isCarId, type CarId } from '../sim/content/cars';
import {
  MAX_POWER_LEVEL as MAX_SPRINT_POWER_LEVEL,
  isPowerId as isSprintPowerId,
  type PowerId as SprintPowerId,
} from '../sim/content/powers';
import type { LookId } from '../sim/modes/types';

const MAX_START_MS = 5 * 60_000;

/** The Mule's cap; other cars cut it down to their own. */
const MAX_SQUAD = 80;
const MAX_SLOTS = 5;

const NEW_MODES = ['sprint', 'practice'] as const;
const LOOK_IDS: readonly LookId[] = ['day', 'dusk', 'night'];

/** Debug links such as `?play=sprint&t=45&squad=40&powers=tesla_coil:3&god=1&seed=7&debug=1`. */
export interface DebugParams {
  /** `play=1`, `play=sprint` or `play=practice`: skip the title and start that kind of run. */
  readonly skipTo: 'legacy' | 'sprint' | 'practice' | null;
  /** `debug=1`: FPS and object counter, and `window.__game` for scripts. */
  readonly overlay: boolean;
  /** `seed=123`: seed used for every run on this page. */
  readonly seed: number | null;
  /** `t=90` or `t=1:30`, up to 5:00. */
  readonly startMs: number;
  /** `char=ranger` */
  readonly characterId?: CharacterId;
  /** `weapon=shotgun` */
  readonly weaponId?: WeaponId;
  /** `powers=lightning:3,thorns` (level defaults to 1) */
  readonly powers: ReadonlyMap<PowerId, number>;
  /** The same parameter, read as sprint powers: `powers=tesla_coil:3` */
  readonly sprintPowers: ReadonlyMap<SprintPowerId, number>;
  /** `car=longhorn`: sprint and practice. */
  readonly car: CarId | null;
  /** `slots=5`: how many powers fit, 1–5, in place of the mode's own number. */
  readonly slots: number | null;
  /** `squad=40`: sprint and practice, 0–80. */
  readonly squad: number | null;
  /** `god=1`: hits cost no health. */
  readonly godMode: boolean;
  /** `look=dusk`: road look, in place of the mode's own. */
  readonly look: LookId | null;
  /** `gallery=1`: show every sprite instead of the game. */
  readonly gallery: boolean;
}

function parseSeed(raw: string | null): number | null {
  if (raw === null || !/^\d{1,10}$/.test(raw)) return null;
  const seed = Number(raw);
  return seed <= 0xffffffff ? seed : null;
}

function parseStartMs(raw: string | null): number {
  const match = /^(?:(\d{1,2}):)?(\d{1,3})$/.exec(raw ?? '');
  if (match === null) return 0;
  const minutes = Number(match[1] ?? 0);
  const seconds = Number(match[2]);
  if (match[1] !== undefined && seconds > 59) return 0;
  const ms = (minutes * 60 + seconds) * 1000;
  return ms <= MAX_START_MS ? ms : 0;
}

function parseSquad(raw: string | null): number | null {
  if (raw === null || !/^\d{1,2}$/.test(raw)) return null;
  const squad = Number(raw);
  return squad <= MAX_SQUAD ? squad : null;
}

function parseSlots(raw: string | null): number | null {
  const slots = Number(raw ?? NaN);
  return Number.isInteger(slots) && slots >= 1 && slots <= MAX_SLOTS ? slots : null;
}

function parsePowers<Id extends string>(
  raw: string | null,
  isId: (id: string) => id is Id,
  maxLevel: number,
): ReadonlyMap<Id, number> {
  const powers = new Map<Id, number>();
  for (const entry of (raw ?? '').split(',')) {
    const [id = '', levelRaw = '1', ...rest] = entry.trim().split(':');
    const level = Number(levelRaw);
    const validLevel = Number.isInteger(level) && level >= 1 && level <= maxLevel;
    if (isId(id) && validLevel && rest.length === 0) {
      powers.set(id, level);
    }
  }
  return powers;
}

/** Anything missing, unknown or out of range is ignored. */
export function parseDebugParams(search: string): DebugParams {
  const query = new URLSearchParams(search);
  const flag = (name: string): boolean => query.get(name) === '1';
  const characterId = query.get('char') ?? '';
  const weaponId = query.get('weapon') ?? '';
  const car = query.get('car') ?? '';
  return {
    skipTo: flag('play') ? 'legacy' : (NEW_MODES.find((mode) => mode === query.get('play')) ?? null),
    overlay: flag('debug'),
    seed: parseSeed(query.get('seed')),
    startMs: parseStartMs(query.get('t')),
    ...(isCharacterId(characterId) ? { characterId } : {}),
    ...(isWeaponId(weaponId) ? { weaponId } : {}),
    powers: parsePowers(query.get('powers'), isPowerId, MAX_POWER_LEVEL),
    sprintPowers: parsePowers(query.get('powers'), isSprintPowerId, MAX_SPRINT_POWER_LEVEL),
    car: isCarId(car) ? car : null,
    slots: parseSlots(query.get('slots')),
    squad: parseSquad(query.get('squad')),
    godMode: flag('god'),
    look: LOOK_IDS.find((id) => id === query.get('look')) ?? null,
    gallery: flag('gallery'),
  };
}

/** Practice, and runs with a head start or anything else picked by hand, must not touch the save. */
export function isAssistedRun(p: DebugParams): boolean {
  return (
    p.skipTo === 'practice' ||
    p.startMs > 0 ||
    p.powers.size > 0 ||
    p.sprintPowers.size > 0 ||
    p.car !== null ||
    p.slots !== null ||
    p.squad !== null ||
    p.godMode
  );
}

let cached: DebugParams | null = null;

export function getDebugParams(): DebugParams {
  cached ??= parseDebugParams(window.location.search);
  return cached;
}
