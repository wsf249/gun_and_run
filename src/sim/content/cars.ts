export type CarId = 'rustbucket';

export interface GunDefinition {
  readonly barrels: number;
  readonly barrelSpacing: number;
  readonly volleysPerSecond: number;
  /** Per bullet. */
  readonly damage: number;
  readonly bulletSpeed: number;
}

export interface CarDefinition {
  readonly id: CarId;
  readonly displayName: string;
  readonly maxHealth: number;
  /** Units per second sideways; high enough to feel glued to the thumb. */
  readonly steerSpeed: number;
  readonly gun: GunDefinition;
  /** Extra soldiers from every add gate; already included in the number the gate shows. */
  readonly addGateBonus: number;
}

const CARS: Record<CarId, CarDefinition> = {
  rustbucket: {
    id: 'rustbucket',
    displayName: 'Rustbucket',
    maxHealth: 100,
    steerSpeed: 1500,
    gun: { barrels: 2, barrelSpacing: 26, volleysPerSecond: 8, damage: 5.44, bulletSpeed: 1300 },
    addGateBonus: 2,
  },
};

export function getCar(id: CarId): CarDefinition {
  return CARS[id];
}
