import type { CarId } from '../../../src/sim/content/cars';
import type { PowerId } from '../../../src/sim/content/powers';
import { STAGES, unlockedBefore, type StageDefinition } from '../../../src/sim/modes/campaign';
import { GLUE } from './units';

/** The stage that hands something out, or null if it is there from the start. */
function stageOf(id: CarId | PowerId): StageDefinition | null {
  const { cars, powers } = unlockedBefore(1);
  if ([...cars, ...powers].some((open) => open === id)) return null;
  const stage = STAGES.find(({ unlocks }) => unlocks.some((unlock) => unlock.id === id));
  if (stage === undefined) throw new Error(`No stage unlocks ${id}`);
  return stage;
}

export const isOpenFromStart = (id: CarId | PowerId): boolean => stageOf(id) === null;

export function unlockWords(id: CarId | PowerId): string {
  const stage = stageOf(id);
  return stage === null ? 'From the start' : `Beat stage ${stage.number}, ${stage.name}`;
}

/** What `unlockCell` means. */
export const UNLOCK_NOTE = 'Unlock says which stage to beat to get it. Start means you have it from the start.';

/** For a narrow column. */
export function unlockCell(id: CarId | PowerId): string {
  const stage = stageOf(id);
  return stage === null ? 'Start' : `Stage${GLUE}${stage.number}`;
}
