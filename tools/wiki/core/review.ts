import { outside } from './blocks';
import { sameFacts } from './facts';
import type { PageRecord } from './page';
import type { Files, Problem } from './site';

/** What someone looked at last, so that the wiki notices when it changes. Kept in `reviewed.json`. */
export interface Reviewed {
  /** By page: the rules it describes, as they were when its words were last held against them. */
  readonly rules: Readonly<Record<string, RuleReview>>;
  /** By page: a fingerprint of the sentences that were approved. */
  readonly approved: Readonly<Record<string, string>>;
}

interface RuleReview {
  /** Fingerprints of the code, by file. */
  readonly files: Readonly<Record<string, string>>;
  /** A fingerprint of the page's words, without its numbers. */
  readonly words: string;
  /** Why the words still held although the code had changed. */
  readonly reason?: string;
}

/** Which page describes which rules, and what nobody would notice in the game. Paths as in `sources`. */
export interface Watch {
  readonly pages: Readonly<Record<string, readonly string[]>>;
  readonly unseen: Readonly<Record<string, string>>;
}

export type Approval = 'approved' | 'changed since approved' | 'not reviewed';

export const NOTHING_REVIEWED: Reviewed = { rules: {}, approved: {} };

/** FNV-1a: short, and enough to notice a change. */
function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** Strings are matched first, so that nothing inside one counts as a comment. */
const QUOTED_OR_NOISE = /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\/|\s+/g;
/** Comments and layout don't count. */
const codePrint = (code: string): string => fingerprint(code.replace(QUOTED_OR_NOISE, (_, quoted?: string) => quoted ?? ''));

const codePrints = (files: readonly string[], sources: Files): Readonly<Record<string, string>> =>
  Object.fromEntries(files.flatMap((file) => (sources[file] === undefined ? [] : [[file, codePrint(sources[file])]])));

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();
/** What people wrote on a page. The value of a fact doesn't count, but which fact it is does. */
const prosePrint = (page: string): string => fingerprint(oneLine(sameFacts(outside(page))));
/** Everything a page says, numbers left out. */
const wordPrint = (page: string): string => fingerprint(oneLine(sameFacts(page).replace(/[\d.,]+/g, '')));

export const hasProse = (page: string): boolean => oneLine(outside(page)) !== '';

export function approvalOf(page: string, path: string, { approved }: Reviewed): Approval {
  if (approved[path] === undefined) return 'not reviewed';
  return approved[path] === prosePrint(page) ? 'approved' : 'changed since approved';
}

export function approve(reviewed: Reviewed, path: string, files: Files): Reviewed {
  return { ...reviewed, approved: { ...reviewed.approved, [path]: prosePrint(textOf(files, path)) } };
}

/** The words have been held against the code as it is now. Without a reason they must have changed. */
export function reviewRules(reviewed: Reviewed, path: string, { pages }: Watch, files: Files, sources: Files, reason?: string): Reviewed {
  const watched = pages[path];
  if (watched === undefined) throw new Error(`${path} watches no rules`);
  const words = wordPrint(textOf(files, path));
  if (reason === undefined && reviewed.rules[path]?.words === words) {
    throw new Error(`${path} says the same as when it was last reviewed. Change its words, or say why they still hold: still-true ${path} "<reason>"`);
  }
  return { ...reviewed, rules: { ...reviewed.rules, [path]: { files: codePrints(watched, sources), words, ...(reason === undefined ? {} : { reason }) } } };
}

const textOf = (files: Files, path: string): string => files[`${path}.md`]!;

/** Rules that changed under a page's words, and rules that nobody has given a page. */
export function checkRules(records: readonly PageRecord[], { pages, unseen }: Watch, reviewed: Reviewed, sources: Files): readonly Problem[] {
  const known = new Set(records.map(({ path }) => path));
  const watched = new Set(Object.values(pages).flat());
  const problem = (file: string) => (what: string): Problem => ({ file, what });
  return [
    ...Object.entries(pages).flatMap(([path, files]) => {
      const missing = files.filter((file) => sources[file] === undefined);
      const [before, now] = [reviewed.rules[path]?.files ?? {}, codePrints(files, sources)];
      const changed = [...new Set([...files, ...Object.keys(before)])].filter((file) => before[file] !== now[file]);
      return [
        ...(known.has(path) ? [] : ['watches rules, but is no page']),
        ...missing.map((file) => `watches ${file}, which isn't there`),
        ...(changed.length === 0 ? [] : [`describes rules that have changed: ${changed.join(', ')}. Read it again. If you change its words, run \`npm run wiki -- updated ${path}\` after that; if they still hold, \`npm run wiki -- still-true ${path} "<reason>"\``]),
      ].map(problem(`${path}.md`));
    }),
    ...records.filter(({ path, handwritten }) => handwritten === true && pages[path] === undefined).map(({ path }) => ({ file: `${path}.md`, what: 'has sentences of its own, but watches no rules' })),
    ...[...Object.keys(reviewed.rules).filter((path) => pages[path] === undefined), ...Object.keys(reviewed.approved).filter((path) => !known.has(path))].map((path) => ({ file: REVIEWED_FILE, what: `has a line about ${path}, which nothing needs: delete it` })),
    ...Object.keys(sources).flatMap((file) => {
      const seen = watched.has(file);
      if (seen === (unseen[file] === undefined)) return [];
      return [problem(file)(seen ? 'is watched by a page and also listed as something nobody notices' : 'is watched by no page: say which one describes it, or why players never notice it')];
    }),
    ...Object.keys(unseen).filter((file) => sources[file] === undefined).map((file) => problem(file)("is listed as something nobody notices, but isn't there")),
  ];
}

export const REVIEWED_FILE = 'reviewed.json';

/** One line for each page, in order, so that two branches rarely touch the same one. */
export function printReviewed({ rules, approved }: Reviewed): string {
  const list = (entries: Readonly<Record<string, unknown>>): string => {
    const lines = Object.keys(entries).sort().map((path) => `    ${JSON.stringify(path)}: ${JSON.stringify(entries[path])}`);
    return lines.length === 0 ? '{}' : `{\n${lines.join(',\n')}\n  }`;
  };
  return `{\n  "rules": ${list(rules)},\n  "approved": ${list(approved)}\n}\n`;
}
