import { isCharacterId } from '../game/characters/definitions';
import type { CharacterId } from '../game/characters/types';
import { MAX_POWER_LEVEL, isPowerId } from '../game/powers/definitions';
import type { PowerId } from '../game/powers/types';
import { isWeaponId } from '../game/weapons/definitions';
import type { WeaponId } from '../game/weapons/types';

const MAX_START_MS = 5 * 60_000;

/** Debug links such as `?play=1&t=2:50&powers=lightning:3&god=1&seed=7&debug=1`. */
export interface DebugParams {
  /** `play=1`: skip the title and start a run. */
  readonly skipToRun: boolean;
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
  /** `god=1`: hits cost no health. */
  readonly godMode: boolean;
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

function parsePowers(raw: string | null): ReadonlyMap<PowerId, number> {
  const powers = new Map<PowerId, number>();
  for (const entry of (raw ?? '').split(',')) {
    const [id = '', levelRaw = '1', ...rest] = entry.trim().split(':');
    const level = Number(levelRaw);
    const validLevel = Number.isInteger(level) && level >= 1 && level <= MAX_POWER_LEVEL;
    if (isPowerId(id) && validLevel && rest.length === 0) {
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
  return {
    skipToRun: flag('play'),
    overlay: flag('debug'),
    seed: parseSeed(query.get('seed')),
    startMs: parseStartMs(query.get('t')),
    ...(isCharacterId(characterId) ? { characterId } : {}),
    ...(isWeaponId(weaponId) ? { weaponId } : {}),
    powers: parsePowers(query.get('powers')),
    godMode: flag('god'),
  };
}

/** Runs with a head start, free powers or no damage must not touch the save. */
export function isAssistedRun(p: DebugParams): boolean {
  return p.startMs > 0 || p.powers.size > 0 || p.godMode;
}

let cached: DebugParams | null = null;

export function getDebugParams(): DebugParams {
  cached ??= parseDebugParams(window.location.search);
  return cached;
}
