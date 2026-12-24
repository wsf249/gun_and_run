import type { CarId } from '../../../src/sim/content/cars';
import type { PowerId } from '../../../src/sim/content/powers';
import { STAGES, unlockedBefore, type StageDefinition, type Unlock } from '../../../src/sim/modes/campaign';
import { say, type Text } from '../core/page';
import { linkToStage } from './places';

type UnlockId = Unlock['id'];

/** The stage that hands something out, or null if it is there from the start. */
function stageOf(id: UnlockId): StageDefinition | null {
  const { cars, powers, modes } = unlockedBefore(1);
  if ([...cars, ...powers, ...modes].some((open) => open === id)) return null;
  const stage = STAGES.find(({ unlocks }) => unlocks.some((unlock) => unlock.id === id));
  if (stage === undefined) throw new Error(`No stage unlocks ${id}`);
  return stage;
}

export const isOpenFromStart = (id: CarId | PowerId): boolean => stageOf(id) === null;

export const stageThatOpens = (id: UnlockId): number => {
  const stage = stageOf(id);
  if (stage === null) throw new Error(`${id} is there from the start`);
  return stage.number;
};

export function unlockWords(id: UnlockId): Text {
  const stage = stageOf(id);
  return stage === null ? 'From the start' : say`Beat ${linkToStage(stage.number, `stage ${stage.number}, ${stage.name}`)}`;
}

/** What `unlockCell` means. */
export const UNLOCK_NOTE = 'Unlock says which stage to beat to get it. Start means you have it from the start.';

/** For a narrow column. */
export function unlockCell(id: UnlockId): Text {
  const stage = stageOf(id);
  return stage === null ? 'Start' : [linkToStage(stage.number)];
}
