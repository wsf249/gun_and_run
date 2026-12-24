import { link, say, type PageRecord, type Table, type Text } from '../core/page';
import type { Approval } from '../core/review';

/** Pages that people write on, in reading order, with the line for the index. */
const PROSE = {
  'how-a-run-works': ['How a run works', 'From the first gate to the end'],
  'the-road': ['The road', 'Steering, halves, lanes and yellow'],
  'squad-and-fighting': ['Squad and fighting', 'What shoots, what a hit costs'],
  gates: ['Gates', 'What they do, how to raise them'],
  crates: ['Crates', 'Breaking them, the pick of powers'],
  progression: ['Progression', 'What stays after a run'],
  tips: ['Tips', 'What follows from all this'],
} as const satisfies Readonly<Record<string, readonly [title: string, words: string]>>;

export type ProseId = keyof typeof PROSE;
const PROSE_IDS = Object.keys(PROSE) as readonly ProseId[];

/** These two are mostly tables, and written in files of their own. */
const WITH_TABLES: ReadonlySet<ProseId> = new Set(['gates', 'crates']);

export const prosePages = (): readonly PageRecord[] =>
  PROSE_IDS.filter((id) => !WITH_TABLES.has(id)).map((id) => ({
    id,
    kind: 'page',
    path: id,
    title: PROSE[id][0],
    fields: [],
    notes: [],
    tables: [],
    links: [link('README', 'Index')],
    handwritten: true,
    categories: ['Mechanics'],
  }));

const SHOWN: Readonly<Record<Approval, string>> = { approved: 'Approved', 'changed since approved': 'Changed since approved', 'not reviewed': 'Not reviewed' };

/** The first table of the index. */
export function proseTable(approvalOf: (path: ProseId) => Approval): Table {
  return {
    heading: 'How it plays',
    intro: say`Written by hand; the numbers in them still come out of the game. Review says whether the owner has approved the sentences.`,
    head: ['Page', 'What is in it', 'Review'],
    rows: PROSE_IDS.map((id): readonly Text[] => [[link(id)], PROSE[id][1], SHOWN[approvalOf(id)]]),
  };
}
