import type { CarId } from '../content/cars';
import { NO_CAR_LEVELS, NO_SHARED_LEVELS, priceOf, type RunUpgrades, type SharedTrack, type TrackId } from '../content/upgrades';
import { unlockedBefore } from './campaign';

/**
 * Scrap earned by the time a stage is reached for the first time, by someone who only plays on:
 * measured with the `average` bot, `npm run balance -- 1 career`. The last entry is for a finished
 * campaign.
 */
export const TYPICAL_SCRAP = [0, 95, 210, 355, 515, 710, 1000, 1350, 1790, 2230, 2800] as const;

/** How keen a normal player is on each track: the car's gun and armor first, odds and ends later. */
const WISHES: readonly (readonly [TrackId, number])[] = [
  ['weapon', 1],
  ['armor', 1],
  ['special', 0.6],
  ['start_squad', 0.6],
  ['scrap_income', 0.35],
  ['speed', 0.3],
  ['squad_cap', 0.3],
  ['rerolls', 0.3],
];

/**
 * Spends all it can on one car, as refunds are free and nobody leaves scrap in a car they no
 * longer drive.
 */
export function spendAsUsual(scrap: number): { readonly upgrades: RunUpgrades; readonly left: number } {
  const levels: Record<TrackId, number> = { ...NO_CAR_LEVELS, ...NO_SHARED_LEVELS };
  let left = scrap;
  for (;;) {
    let best: { readonly track: TrackId; readonly price: number; readonly cost: number } | null = null;
    for (const [track, wish] of WISHES) {
      const price = priceOf(track, levels[track]);
      if (price === null) continue;
      if (best === null || price / wish < best.cost) best = { track, price, cost: price / wish };
    }
    // Saves up for what it wants most instead of buying whatever is cheap.
    if (best === null || best.price > left) break;
    levels[best.track] += 1;
    left -= best.price;
  }
  const { weapon, armor, speed, special } = levels;
  const shared: Record<SharedTrack, number> = { ...NO_SHARED_LEVELS };
  for (const track of Object.keys(shared) as SharedTrack[]) shared[track] = levels[track];
  return { upgrades: { car: { weapon, armor, speed, special }, shared }, left };
}

export interface TypicalPlayer {
  readonly car: CarId;
  readonly upgrades: RunUpgrades;
  readonly scrapLeft: number;
}

/** What someone has on reaching a stage; one past the last is a finished campaign. */
export function typicalPlayer(stage: number): TypicalPlayer {
  const { upgrades, left } = spendAsUsual(TYPICAL_SCRAP[stage - 1]!);
  return { car: unlockedBefore(stage).cars.at(-1)!, upgrades, scrapLeft: left };
}
