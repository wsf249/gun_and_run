import { isCarId, type CarId } from '../sim/content/cars';
import { ALL_BOSS_IDS, type BossId } from '../sim/content/enemies';
import type { Threat } from '../sim/content/patterns';
import { MAX_POWER_LEVEL, isPowerId, type PowerId } from '../sim/content/powers';
import { LAST_STAGE } from '../sim/modes/campaign';
import { PREVIEWS } from '../sim/modes/debug';
import type { LookId, ModeId } from '../sim/modes/types';

const MAX_START_MS = 5 * 60_000;
/** The Mule's cap with every upgrade; other cars cut it down to their own. */
const MAX_SQUAD = 90;
const MAX_SLOTS = 5;

/** `play=stage` is the campaign; everything else is called what it is. */
const PLAYABLE: ReadonlyMap<string | null, ModeId> = new Map([
  ['sprint', 'sprint'],
  ['stage', 'campaign'],
  ['endless', 'endless'],
]);
const ALL_THREATS = Object.keys(PREVIEWS) as readonly Threat[];
const LOOK_IDS: readonly LookId[] = ['day', 'dusk', 'night'];

/** Debug links such as `?play=stage&stage=7&squad=40&powers=tesla_coil:3&god=1&seed=7&debug=1`. */
export interface DebugParams {
  /** `play=sprint`, `play=stage` or `play=endless`: skip the garage and start that run. */
  readonly play: ModeId | null;
  /** `stage=7`: which campaign stage, 1–10. */
  readonly stage: number | null;
  /** `boss=hive`: straight to that fight. */
  readonly boss: BossId | null;
  /** `enemy=bomber`: that enemy over and over. */
  readonly enemy: Threat | null;
  /**
   * `save=stage7`: the menus as someone who has just reached that stage. `save=new` is a first
   * launch, `save=done` a finished campaign. Given as the stage reached; 0 is a first launch.
   */
  readonly save: number | null;
  /** `debug=1`: FPS and object counter, and `window.__game` for scripts. */
  readonly overlay: boolean;
  /** `seed=123`: seed used for every run on this page. */
  readonly seed: number | null;
  /** `t=90` or `t=1:30`, up to 5:00. */
  readonly startMs: number;
  /** `powers=tesla_coil:3,recruiter` (level defaults to 1). */
  readonly powers: ReadonlyMap<PowerId, number>;
  /** `car=longhorn` */
  readonly car: CarId | null;
  /** `slots=5`: how many powers fit, 1–5, in place of the mode's own number. */
  readonly slots: number | null;
  /** `squad=40`: 0–90. */
  readonly squad: number | null;
  /** `god=1`: hits cost no health. */
  readonly godMode: boolean;
  /** `look=dusk`: road look, in place of the mode's own. */
  readonly look: LookId | null;
  /** `quality=0` to `3`: picture quality, which otherwise follows the device. */
  readonly quality: number | null;
  /** `gallery=1`: show every sprite instead of the game. `gallery=sound` opens it at the sounds. */
  readonly gallery: 'art' | 'sound' | null;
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

function parseWhole(raw: string | null, min: number, max: number): number | null {
  if (raw === null || !/^\d{1,2}$/.test(raw)) return null;
  const value = Number(raw);
  return value >= min && value <= max ? value : null;
}

function parseSave(raw: string | null): number | null {
  if (raw === 'new') return 0;
  if (raw === 'done') return LAST_STAGE + 1;
  return parseWhole(/^stage(\d+)$/.exec(raw ?? '')?.[1] ?? null, 1, LAST_STAGE);
}

function parsePowers(raw: string | null): ReadonlyMap<PowerId, number> {
  const powers = new Map<PowerId, number>();
  for (const entry of (raw ?? '').split(',')) {
    const [id = '', levelRaw = '1', ...rest] = entry.trim().split(':');
    const level = Number(levelRaw);
    const validLevel = Number.isInteger(level) && level >= 1 && level <= MAX_POWER_LEVEL;
    if (isPowerId(id) && validLevel && rest.length === 0) powers.set(id, level);
  }
  return powers;
}

/** Anything missing, unknown or out of range is ignored. */
export function parseDebugParams(search: string): DebugParams {
  const query = new URLSearchParams(search);
  const flag = (name: string): boolean => query.get(name) === '1';
  const car = query.get('car') ?? '';
  const boss = ALL_BOSS_IDS.find((id) => id === query.get('boss')) ?? null;
  const enemy = ALL_THREATS.find((id) => id === query.get('enemy')) ?? null;
  return {
    // A boss or an enemy on its own is a piece of the campaign.
    play: PLAYABLE.get(query.get('play')) ?? (boss !== null || enemy !== null ? 'campaign' : null),
    stage: parseWhole(query.get('stage'), 1, LAST_STAGE),
    boss,
    enemy,
    save: parseSave(query.get('save')),
    overlay: flag('debug'),
    seed: parseSeed(query.get('seed')),
    startMs: parseStartMs(query.get('t')),
    powers: parsePowers(query.get('powers')),
    car: isCarId(car) ? car : null,
    slots: parseWhole(query.get('slots'), 1, MAX_SLOTS),
    squad: parseWhole(query.get('squad'), 0, MAX_SQUAD),
    godMode: flag('god'),
    look: LOOK_IDS.find((id) => id === query.get('look')) ?? null,
    quality: parseWhole(query.get('quality'), 0, 3),
    gallery: query.get('gallery') === 'sound' ? 'sound' : flag('gallery') ? 'art' : null,
  };
}

/** Links that skip ahead or change a run never read or write the player's save. */
export function isDebugSession(p: DebugParams): boolean {
  return (
    p.play !== null ||
    p.stage !== null ||
    p.save !== null ||
    p.startMs > 0 ||
    p.powers.size > 0 ||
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
