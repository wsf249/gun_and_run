import { getCar, hasSoldiers, type CarId } from '../sim/content/cars';
import { NO_SUPPLIES, fitSupplies, powersFor, priceOfSupplies, type Supplies } from '../sim/content/supplies';
import { CAR_TRACKS, NO_CAR_LEVELS, SHARED_TRACKS, priceOf, spentOn, type CarTrack, type Levels, type RunUpgrades, type SharedTrack } from '../sim/content/upgrades';
import type { PowerId } from '../sim/content/powers';
import { LAST_STAGE, STAGES, getStage, unlockedBefore, type Unlock } from '../sim/modes/campaign';
import type { ModeId } from '../sim/modes/types';
import type { RunResult } from '../sim/run/Run';
import { MOST_SCRAP, type Bests, type SaveData } from './SaveData';

/** What can happen to a save. Every function returns a new one and leaves the old one alone. */

/** Cars, powers and modes this player may use. */
export const unlockedIn = (save: SaveData): ReturnType<typeof unlockedBefore> => unlockedBefore(save.cleared + 1);

/** The powers that crates can offer this player in this car. */
export const powersIn = (save: SaveData, car: CarId): readonly PowerId[] => powersFor(unlockedIn(save).powers, hasSoldiers(getCar(car)));

/** The stage that comes next, or the last one again once all are beaten. */
export const nextStage = (save: SaveData): number => Math.min(save.cleared + 1, LAST_STAGE);

/** The stage whose win opens this. */
export function stageThatOpens(kind: Unlock['kind'], id: string): number {
  return STAGES.find(({ unlocks }) => unlocks.some((unlock) => unlock.kind === kind && unlock.id === id))?.number ?? 1;
}

export const carLevels = (save: SaveData, car: CarId): Levels<CarTrack> => save.carLevels[car] ?? NO_CAR_LEVELS;

export const upgradesFor = (save: SaveData, car: CarId): RunUpgrades => ({ car: carLevels(save, car), shared: save.sharedLevels });

/** A track of one car, or one that all cars share. */
export type Upgrade = { readonly car: CarId; readonly track: CarTrack } | { readonly car: null; readonly track: SharedTrack };

export const levelOf = (save: SaveData, upgrade: Upgrade): number =>
  upgrade.car === null ? save.sharedLevels[upgrade.track] : carLevels(save, upgrade.car)[upgrade.track];

function withLevel(save: SaveData, upgrade: Upgrade, level: number, scrap: number): SaveData {
  if (upgrade.car === null) return { ...save, scrap, sharedLevels: { ...save.sharedLevels, [upgrade.track]: level } };
  const levels = { ...carLevels(save, upgrade.car), [upgrade.track]: level };
  return { ...save, scrap, carLevels: { ...save.carLevels, [upgrade.car]: levels } };
}

const paid = (save: SaveData, amount: number): number => Math.min(MOST_SCRAP, save.scrap + amount);

/** One level more, or the same save when it is maxed or too dear. */
export function buy(save: SaveData, upgrade: Upgrade): SaveData {
  const level = levelOf(save, upgrade);
  const price = priceOf(upgrade.track, level);
  return price === null || price > save.scrap ? save : withLevel(save, upgrade, level + 1, save.scrap - price);
}

/** One level less, for the full price of it. */
export function refund(save: SaveData, upgrade: Upgrade): SaveData {
  const level = levelOf(save, upgrade);
  return level === 0 ? save : withLevel(save, upgrade, level - 1, paid(save, priceOf(upgrade.track, level - 1)!));
}

/** The tracks of a car, or the ones all cars share. */
export const upgradesOf = (car: CarId | null): readonly Upgrade[] =>
  car === null ? SHARED_TRACKS.map((track) => ({ car, track })) : CAR_TRACKS.map((track) => ({ car, track }));

export const canBuyAny = (save: SaveData, car: CarId): boolean =>
  [...upgradesOf(car), ...upgradesOf(null)].some((upgrade) => buy(save, upgrade) !== save);

/** Everything back from one car, or from the tracks all cars share. */
export const refundAll = (save: SaveData, car: CarId | null): SaveData =>
  upgradesOf(car).reduce((next, upgrade) => {
    let own = next;
    while (levelOf(own, upgrade) > 0) own = refund(own, upgrade);
    return own;
  }, save);

/** What a refund of everything on this car would pay. */
export const scrapIn = (save: SaveData, car: CarId): number =>
  CAR_TRACKS.reduce((sum, track) => sum + spentOn(track, carLevels(save, car)[track]), 0);

/** The player's other cars with upgrades to sell, richest first. Null stands for the squad: then every car counts. */
export const carsToSell = (save: SaveData, car: CarId | null): readonly CarId[] =>
  unlockedIn(save)
    .cars.filter((other) => other !== car && scrapIn(save, other) > 0)
    .sort((a, b) => scrapIn(save, b) - scrapIn(save, a));

/** The store is open, and not for the sprint: its scores are about play alone. */
export const sellsFor = (save: SaveData, mode: ModeId): boolean => mode !== 'sprint' && unlockedIn(save).store;

/** What the store sells this player for a run in this car, out of all that they asked for. */
export const suppliesFor = (save: SaveData, car: CarId, wanted: Supplies): Supplies => (unlockedIn(save).store ? fitSupplies(wanted, powersIn(save, car)) : NO_SUPPLIES);

/** Pays for all of it, or for nothing: then the save is the same. */
export function paySupplies(save: SaveData, supplies: Supplies): SaveData {
  const price = priceOfSupplies(supplies);
  return price === 0 || price > save.scrap ? save : { ...save, scrap: save.scrap - price };
}

/** A run that is still going: what it has earned since the last time, and how far endless has come. */
export function bank(save: SaveData, scrap: number, mode: ModeId, metres: number): SaveData {
  const { bests } = save;
  const endless = mode === 'endless' ? Math.max(bests.endless, metres) : bests.endless;
  return { ...save, scrap: paid(save, scrap), bests: { ...bests, endless } };
}

export interface RunOutcome {
  /** What this win opened; empty when the stage had been beaten before. */
  readonly unlocks: readonly Unlock[];
  /** Points, metres or ms, for the mode and stage played; null if there was none yet. */
  readonly bestBefore: number | null;
  readonly isBest: boolean;
}

/**
 * Everything a finished run changes, apart from its scrap, which is banked along the way.
 * `before` are the bests from before the run, as banking may have raised them since.
 */
export function finishRun(save: SaveData, result: RunResult, before: Bests): { readonly save: SaveData; readonly outcome: RunOutcome } {
  const { bests } = save;
  const started = true;
  if (result.mode !== 'campaign') {
    const best = before[result.mode];
    // Not `before`: another tab may have set a better one in the meantime.
    const next = { ...bests, [result.mode]: Math.max(bests[result.mode], result.score) };
    return { save: { ...save, started, bests: next }, outcome: { unlocks: [], bestBefore: best > 0 ? best : null, isBest: result.score > best } };
  }
  const stage = result.stage!;
  const bestBefore = bests.stageMs[stage] ?? null;
  if (!result.won) {
    const closest = stage === save.cleared + 1 ? Math.max(bests.closest, result.reached) : bests.closest;
    return { save: { ...save, started, bests: { ...bests, closest } }, outcome: { unlocks: [], bestBefore, isBest: false } };
  }
  const first = stage > save.cleared;
  const isBest = bestBefore === null || result.timeMs < bestBefore;
  const stageMs = isBest ? { ...bests.stageMs, [stage]: Math.round(result.timeMs) } : bests.stageMs;
  return {
    save: { ...save, started, cleared: Math.max(save.cleared, stage), bests: { ...bests, stageMs, closest: first ? 0 : bests.closest } },
    outcome: { unlocks: first ? getStage(stage).unlocks : [], bestBefore, isBest },
  };
}
