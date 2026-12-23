import type { CarDefinition } from './cars';

/** What the garage has done to a run. The garage itself decides what each level is worth. */
export interface RunUpgrades {
  /** Multiplies the damage of the car's own gun. */
  readonly weapon: number;
  /** Multiplies the car's health. */
  readonly armor: number;
  /** Multiplies its steering speed. */
  readonly speed: number;
  /** Soldiers, or cells, on top of the mode's own numbers. */
  readonly startSquad: number;
  readonly squadCap: number;
}

export const NO_UPGRADES: RunUpgrades = { weapon: 1, armor: 1, speed: 1, startSquad: 0, squadCap: 0 };

export function upgradeCar(car: CarDefinition, { weapon, armor, speed }: RunUpgrades): CarDefinition {
  return {
    ...car,
    maxHealth: Math.round(car.maxHealth * armor),
    steerSpeed: car.steerSpeed * speed,
    gun: { ...car.gun, damage: car.gun.damage * weapon },
  };
}
