import type { CarId } from '../sim/content/cars';
import { NO_SUPPLIES, type Supplies } from '../sim/content/supplies';
import type { Run } from '../sim/run/Run';
import { bank, finishRun, paySupplies, suppliesFor, type RunOutcome } from './progress';
import type { Bests } from './SaveData';
import type { SaveStore } from './SaveStore';

/** Call as a run starts. Returns what was paid for and belongs into it: everything that was wanted, or nothing. */
export function sellSupplies(store: SaveStore, car: CarId, wanted: Supplies): Supplies {
  let sold = NO_SUPPLIES;
  store.update((save) => {
    const supplies = suppliesFor(save, car, wanted);
    const after = paySupplies(save, supplies);
    if (after !== save) sold = supplies;
    return after;
  });
  return sold;
}

/**
 * Puts what one run earns into the save. It can be asked at any moment, such as when the page is
 * about to close, and never pays the same scrap twice.
 */
export class RunBank {
  private banked = 0;
  private readonly before: Bests;

  constructor(
    private readonly store: SaveStore,
    private readonly run: Pick<Run, 'scrap' | 'metres' | 'mode' | 'result'>,
  ) {
    this.before = store.data.bests;
  }

  /** The run may go on after this. */
  keep(): void {
    const { scrap, mode, metres } = this.run;
    if (scrap === this.banked) return;
    const earned = scrap - this.banked;
    this.banked = scrap;
    this.store.update((save) => bank(save, earned, mode.id, metres));
  }

  /** The player leaves without finishing. */
  quit(): void {
    this.keep();
    this.store.update((save) => (save.started ? save : { ...save, started: true }));
  }

  /** The run has a result. */
  finish(): RunOutcome {
    this.keep();
    let outcome: RunOutcome = { unlocks: [], bestBefore: null, isBest: false };
    this.store.update((save) => {
      const done = finishRun(save, this.run.result!, this.before);
      outcome = done.outcome;
      return done.save;
    });
    return outcome;
  }
}
