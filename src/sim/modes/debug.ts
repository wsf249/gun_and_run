import type { BossId } from '../content/enemies';
import type { PatternId, Threat } from '../content/patterns';
import { STAGES, stageMode } from './campaign';
import type { ModeConfig } from './types';

/** What `?enemy=` can show: each threat on its own. */
export const PREVIEWS: Record<Threat, readonly PatternId[]> = {
  rammer: ['rammerAdds'],
  hazards: ['twoWrecks', 'mineRow', 'wideGap', 'tightGap'],
  shieldTruck: ['shieldAlone'],
  bomber: ['bomberAlone'],
  leaper: ['leapersAlone'],
  chainPair: ['chainAlone'],
  drumTruck: ['drumsAlone'],
  weaver: ['weaversAlone'],
  slidingGates: ['slidingAdds'],
};

/** How long before the meeting a boss link starts: enough to see the road first. */
const LEAD_MS = 1200;

/** Where a run of `bossMode` should start, so squad and raiders are what they would be by then. */
export function bossStartMs(mode: ModeConfig): number {
  return mode.meetings[0]!.atMs - LEAD_MS;
}

/** One boss and nothing else, as strong as in the last stage up to `base` that has it. */
export function bossMode(id: BossId, base: ModeConfig | null): ModeConfig {
  const has = (n: number): boolean => STAGES[n - 1]!.meetings.some((meeting) => meeting.id === id);
  const numbers = STAGES.map((stage) => stage.number).filter(has);
  const number = numbers.filter((n) => n <= (base?.stage ?? 0)).at(-1) ?? numbers[0]!;
  const mode = stageMode(number);
  const meeting = mode.meetings.filter((m) => m.id === id).at(-1)!;
  return { ...mode, beats: [], stream: null, lessons: [], meetings: [meeting] };
}

/** One enemy over and over, on the road of the stage that introduces it. */
export function previewMode(enemy: Threat, base: ModeConfig | null): ModeConfig {
  const home = STAGES.find((stage) => stage.introduces.some(({ threat }) => threat === enemy))!;
  const mode = base ?? stageMode(home.number);
  return {
    ...mode,
    beats: [],
    lessons: [],
    meetings: [],
    rota: null,
    lengthMs: null,
    finale: null,
    stream: { fromMs: 5_000, everyMs: [[0, 9_000]], firstCrateMs: Infinity, crateEveryMs: Infinity, crateDecks: [], decks: [{ fromMs: 0, patterns: PREVIEWS[enemy] }] },
  };
}
