import { changeOutside, newPage, outside, replaceBlocks } from './blocks';
import { factProblems, fillFacts, withoutFacts, type Facts } from './facts';
import { renderBlocks } from './markdown';
import type { PageRecord } from './page';
import { hasProse } from './review';

export interface Wiki {
  readonly pages: readonly PageRecord[];
  readonly facts: Facts;
  /** What no page may say, and why. */
  readonly banned: readonly { readonly words: RegExp; readonly why: string }[];
}

/** Text of each file by its path below the wiki's folder, such as `cars/mule.md`. */
export type Files = Readonly<Record<string, string>>;

export interface Problem {
  readonly file: string;
  readonly what: string;
}

const fileOf = ({ path }: PageRecord): string => `${path}.md`;
const withLf = (text: string): string => text.replaceAll('\r\n', '\n');

/**
 * What the wiki's files should be, given what they are now. Missing pages are made; pages nobody
 * asks for are kept, as they may hold something written by hand.
 */
export function render({ pages, facts }: Wiki, current: Files): { readonly files: Files; readonly problems: readonly Problem[] } {
  const titles = new Map(pages.map(({ path, title }) => [path, title]));
  const files: Record<string, string> = {};
  const problems: Problem[] = [];
  for (const [file, text] of Object.entries(current)) files[file] = withLf(text);
  for (const page of pages) {
    const file = fileOf(page);
    const blocks = renderBlocks(page, titles);
    const before = files[file];
    const { text, problems: wrong } = before === undefined ? { text: newPage(blocks), problems: [] } : replaceBlocks(before, blocks);
    files[file] = text;
    problems.push(...wrong.map((what) => ({ file, what })));
  }
  for (const file of Object.keys(files)) files[file] = changeOutside(files[file]!, (words) => fillFacts(words, facts));
  return { files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))), problems };
}

/** Everything that is wrong with the files apart from being out of date. */
export function check({ pages, facts, banned }: Wiki, files: Files): readonly Problem[] {
  const wanted = new Set(pages.map(fileOf));
  const byHand = new Set(pages.filter(({ handwritten }) => handwritten === true).map(fileOf));
  const texts = Object.entries(files).map(([file, text]) => [file, withLf(text)] as const);
  const titles = texts.map(([file, text]) => ({ file, title: titleOf(text) }));
  return texts.flatMap(([file, text]) => {
    const words = outside(text);
    const title = titleOf(text);
    const twin = titles.find((other) => other.file !== file && other.title?.toLowerCase() === title?.toLowerCase());
    return [
      ...(wanted.has(file) ? [] : ['is about something that no longer exists: delete it, or move what is worth keeping']),
      ...(title === undefined ? ['has no title'] : titleProblems(title)),
      ...(title !== undefined && twin !== undefined ? [`has the same title as ${twin.file}`] : []),
      ...factProblems(words, facts),
      ...typedNumbers(words),
      ...brokenLinks(file, text, files),
      ...(byHand.has(file) && !hasProse(text) ? ['has no sentences of its own: write them between its blocks'] : []),
      ...banned.filter((ban) => ban.words.test(text) || ban.words.test(file)).map(({ why }) => why),
    ].map((what) => ({ file, what }));
  });
}

/** Every picture that a page shows is there, and no other. What is in them can't be compared: machines draw a little differently. */
export function checkImages(pages: readonly PageRecord[], images: readonly string[]): readonly Problem[] {
  const wanted = new Set(pages.flatMap(({ image }) => (image === undefined ? [] : [image.file])));
  return [
    ...[...wanted].filter((file) => !images.includes(file)).map((file) => ({ file, what: 'is missing: run `npm run art -- wiki`' })),
    ...images.filter((file) => !wanted.has(file)).map((file) => ({ file, what: 'is shown on no page: delete it' })),
  ];
}

const titleOf = (text: string): string | undefined => /^# (.+)$/m.exec(text)?.[1]?.trim();

/** MediaWiki takes none of these in a page's title. */
function titleProblems(title: string): string[] {
  const bad = title.match(/[#<>[\]|{}_]|^[:/.]|%[0-9a-f]{2}|~{3}/i);
  return bad === null ? [] : [`has "${bad[0]}" in its title, which MediaWiki doesn't allow`];
}

/** Numbers belong in facts. The ones that count a list, or are part of an address, are fine. */
function typedNumbers(words: string): string[] {
  const plain = withoutFacts(words)
    .replace(/\]\([^)]*\)/g, ']')
    .replace(/^\s*\d+\. /gm, '');
  return plain
    .split('\n')
    .filter((line) => /\d/.test(line))
    .map((line) => `has a typed number, use a fact instead: "${line.trim()}"`);
}

function brokenLinks(file: string, text: string, files: Files): string[] {
  return [...text.matchAll(/\]\(\s*<?([^)\s>]+)/g)]
    .map(([, address]) => address!)
    .filter((address) => !/^(https?:|mailto:|#)/.test(address) && !Object.hasOwn(files, resolve(file, address.replace(/#.*$/, ''))))
    .map((address) => `links to ${address}, which isn't there`);
}

function resolve(from: string, address: string): string {
  const parts = from.split('/').slice(0, -1);
  for (const piece of address.split('/')) {
    if (piece === '..') {
      if (parts.pop() === undefined) return '';
    } else if (piece !== '.') parts.push(piece);
  }
  return parts.join('/');
}
