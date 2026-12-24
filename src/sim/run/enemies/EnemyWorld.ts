import type { Rng } from '../../rng';
import type { Car } from '../Car';
import type { Formation } from '../Formation';
import type { Packs } from '../Packs';
import type { PowerBook } from '../PowerBook';
import type { Ramming } from '../Ramming';
import type { RunContext } from '../RunContext';
import type { Soldiers } from '../Soldiers';
import type { Warnings } from '../Warnings';

/** What enemies may use. */
export interface EnemyWorld {
  readonly ctx: RunContext;
  readonly car: Car;
  readonly formation: Formation;
  readonly soldiers: Soldiers;
  readonly powers: PowerBook;
  readonly ramming: Ramming;
  readonly warnings: Warnings;
  readonly packs: Packs;
  readonly rng: Rng;
}
