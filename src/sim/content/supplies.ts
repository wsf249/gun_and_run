import { hasSoldiers, type CarDefinition } from './cars';
import { POWERS, type PowerId } from './powers';

/** What the store sells. Everything lasts for one run and is sold once a run. */
export type SupplyId = 'start_power' | 'order' | 'leave_out' | 'rerolls' | 'soldiers' | 'plates';

/**
 * Prices are meant to hurt: a run pays 200 to 300, and nothing in here may ever earn back what it
 * costs. `npm run balance -- 4 store` measures both.
 */
export const SUPPLY_PRICES: Readonly<Record<SupplyId, number>> = {
  start_power: 250,
  order: 200,
  soldiers: 150,
  plates: 150,
  rerolls: 100,
  leave_out: 80,
};

export const SUPPLY = {
  soldiers: 6,
  /** Share of the car's health that comes on top. */
  plates: 0.15,
  rerolls: 2,
  /** Powers that may be left out at most. */
  leaveOut: 3,
  /** Crates keep at least this many powers to offer: a full set of slots, and one draft more. */
  leastPool: 8,
} as const;

export const ALL_SUPPLIES = Object.keys(SUPPLY_PRICES) as readonly SupplyId[];

/** What a player takes into one run. */
export interface Supplies {
  /** Owned from the start. */
  readonly start_power: PowerId | null;
  /** On offer in every draft for as long as it can be taken. */
  readonly order: PowerId | null;
  /** Never on offer. */
  readonly leave_out: readonly PowerId[];
  readonly rerolls: boolean;
  readonly soldiers: boolean;
  readonly plates: boolean;
}

export const NO_SUPPLIES: Supplies = { start_power: null, order: null, leave_out: [], rerolls: false, soldiers: false, plates: false };

export function hasSupply(supplies: Supplies, id: SupplyId): boolean {
  const choice = supplies[id];
  return typeof choice === 'boolean' ? choice : choice !== null && choice.length > 0;
}

export const withoutSupply = (supplies: Supplies, id: SupplyId): Supplies => ({ ...supplies, [id]: NO_SUPPLIES[id] });

export const priceOfSupplies = (supplies: Supplies): number => ALL_SUPPLIES.reduce((sum, id) => sum + (hasSupply(supplies, id) ? SUPPLY_PRICES[id] : 0), 0);

/** Leaves out whatever goes over the budget, so that what a player bought last can be had again as far as it goes. */
export const withinBudget = (supplies: Supplies, scrap: number): Supplies =>
  ALL_SUPPLIES.reduce((kept, id) => {
    const more = { ...kept, [id]: supplies[id] };
    return priceOfSupplies(more) <= scrap ? more : kept;
  }, NO_SUPPLIES);

/** Those of the player's powers that are of any use to this car. */
export const powersFor = (unlocked: readonly PowerId[], onFoot: boolean): readonly PowerId[] => unlocked.filter((id) => onFoot || !POWERS[id].needsSquad);

/** Drops whatever would do nothing, so that nobody pays for it: `pool` is what crates could offer. */
export function fitSupplies(supplies: Supplies, pool: readonly PowerId[]): Supplies {
  const known = (id: PowerId | null): PowerId | null => (id !== null && pool.includes(id) ? id : null);
  const start_power = known(supplies.start_power);
  const order = known(supplies.order);
  const most = Math.max(0, Math.min(SUPPLY.leaveOut, pool.length - SUPPLY.leastPool));
  const leave_out = [...new Set(supplies.leave_out)].filter((id) => known(id) !== null && id !== start_power && id !== order).slice(0, most);
  return { ...supplies, start_power, order, leave_out };
}

export const withPlates = (car: CarDefinition): CarDefinition => ({ ...car, maxHealth: Math.round(car.maxHealth * (1 + SUPPLY.plates)) });

/** A name, and what it does in one short line. */
export function supplyWords(id: SupplyId, car: CarDefinition): readonly [name: string, line: string] {
  switch (id) {
    case 'start_power':
      return ['Starting power', 'Start with a power you pick'];
    case 'order':
      return ['Supply order', 'Every crate offers your pick'];
    case 'leave_out':
      return ['Leave out', `Up to ${SUPPLY.leaveOut} powers never show up`];
    case 'rerolls':
      return ['Extra rerolls', `Swap the cards ${SUPPLY.rerolls} more times`];
    case 'soldiers':
      return ['Head start', `+${SUPPLY.soldiers} ${hasSoldiers(car) ? 'soldiers' : 'cells'} at the start`];
    case 'plates':
      return ['Spare plates', `+${Math.round(SUPPLY.plates * 100)}% car health`];
  }
}
