import { getCar } from '../../../src/sim/content/cars';
import { getPattern, threatsIn, type Pattern, type PatternExtra, type Threat } from '../../../src/sim/content/patterns';
import { STAGES, STARTER_CAR, stageMode } from '../../../src/sim/modes/campaign';
import { ENDLESS } from '../../../src/sim/modes/endless';
import { SPRINT } from '../../../src/sim/modes/sprint';
import type { DeckPlan, ModeConfig } from '../../../src/sim/modes/types';
import { RunContext } from '../../../src/sim/run/RunContext';
import { soldiersLost } from '../../../src/sim/run/strength';
import { link, type PageLink, type Text } from '../core/page';
import { GLUE, clock, whole } from './units';

/** A moment of a mode, with everything that rises with time as it is by then. */
export interface Place {
  /** For the first cell of a row. */
  readonly where: Text;
  readonly atMs: number;
  readonly ctx: RunContext;
}

/** Endless has no end to look at; this is where many first runs do. */
const LATE_MS = 300_000;

export const stagePath = (number: number): string => `stages/${number}`;
export const linkToStage = (number: number, text = `Stage${GLUE}${number}`): PageLink => link(stagePath(number), text);

const place = (where: Text, mode: ModeConfig, atMs: number): Place => ({ where, atMs, ctx: contextAt(mode, atMs) });

/** The car makes no difference to what the road brings. */
export const contextAt = (mode: ModeConfig, atMs: number): RunContext => new RunContext(mode, getCar(STARTER_CAR), atMs, false);
export const stageEnd = (number: number): Place => {
  const mode = stageMode(number);
  return place([linkToStage(number)], mode, mode.lengthMs!);
};
export const endlessAt = (atMs: number): Place => place([link('modes/endless'), ` ${clock(atMs)}`], ENDLESS, atMs);
export const sprintEnd = (): Place => place([link('modes/sprint')], SPRINT, SPRINT.finale.atMs);

/** Every stage at its end, endless late on and the sprint, as far as they have what is asked for. */
export function placesWith(has: (pattern: Pattern) => boolean): readonly Place[] {
  return [...STAGES.map(({ number }) => stageEnd(number)), endlessAt(LATE_MS), sprintEnd()].filter(({ ctx }) => patternsOf(ctx.mode).some(has));
}

export const everyPlace = (): readonly Place[] => placesWith(() => true);

export const firstStageWith = (has: (pattern: Pattern) => boolean): number => STAGES.find(({ number }) => patternsOf(stageMode(number)).some(has))!.number;

export const hasExtra =
  (kind: PatternExtra['kind']) =>
  ({ extras }: Pattern): boolean =>
    extras.some((extra) => extra.kind === kind);

/** What a mode can bring besides raiders on foot, gates and crates. */
export const threatsOn = (mode: ModeConfig): ReadonlySet<Threat> => new Set(patternsOf(mode).flatMap(threatsIn));

/** Everything a mode can put on the road, bosses aside. */
function patternsOf({ beats, stream }: ModeConfig): readonly Pattern[] {
  const dealt = stream === null ? [] : [stream.decks, stream.crateDecks].flatMap((plan) => inUse(plan, stream.fromMs));
  return [...beats.flatMap(({ deck }) => deck), ...dealt].map(getPattern);
}

/** Without decks that another replaces before the first card is dealt. */
const inUse = (plan: DeckPlan, fromMs: number): DeckPlan[number]['patterns'][number][] =>
  plan.filter((_, i) => (plan[i + 1]?.fromMs ?? Infinity) > fromMs).flatMap(({ patterns }) => patterns);

/** Two cells: the soldiers and the car health a blow costs there at most. */
export const blow = ({ harm }: RunContext, soldiers: number, carDamage: number): readonly [string, string] => [whole(soldiersLost(soldiers, harm)), whole(carDamage * harm)];

/** What the numbers in a table of places mean. */
export const AT_THE_END = 'Everything gets tougher on the way, so these are the numbers at the end of each stage.';
