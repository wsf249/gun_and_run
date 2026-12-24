import type { Block } from './blocks';
import type { PageLink, PageRecord, Table, Text } from './page';

/** Turns a record into the blocks its page keeps up to date; anything may be written between them. */
export function renderBlocks(record: PageRecord, titles: ReadonlyMap<string, string>): readonly Block[] {
  const { id, kind, path, title, summary, image, fields, notes, tables, closing, links, handwritten } = record;
  const words = (text: Text): string => inline(text, path, titles);
  const top = [
    `# ${title}`,
    // Markdown has no way to give a width.
    ...(image === undefined ? [] : [`<img src="${relative(path, image.file)}" width="${image.width}" alt="${image.alt}">`]),
    ...(summary === undefined ? [] : [words(summary)]),
    ...(fields.length === 0 ? [] : [grid(['', ''], fields.map(({ label, value }) => [label, words(value)]))]),
    ...(notes.length === 0 ? [] : [notes.map((note) => `- ${words(note)}`).join('\n')]),
  ];
  const below = [
    ...tables.flatMap((table) => renderTable(table, words)),
    ...(closing === undefined ? [] : [words(closing)]),
  ];
  const name = `${kind}.${id}`;
  const foot = links.map((to) => words([to])).join(' · ');
  const blocks = handwritten === true ? [[name, top], [`${name}.tables`, below]] as const : [[name, [...top, ...below]]] as const;
  return [...blocks.map(([block, parts]) => ({ name: block, text: parts.join('\n\n') })), { name: `${name}.foot`, text: foot }].filter(({ text }) => text !== '');
}

function renderTable({ heading, intro, head, rows }: Table, words: (text: Text) => string): string[] {
  return [...(heading === undefined ? [] : [`## ${heading}`]), ...(intro === undefined ? [] : [words(intro)]), grid(head, rows.map((row) => row.map(words)))];
}

function grid(head: readonly string[], rows: readonly (readonly string[])[]): string {
  const line = (cells: readonly string[]): string => `| ${cells.map((cell) => cell.replaceAll('|', '\\|')).join(' | ')} |`;
  return [line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n');
}

function inline(text: Text, from: string, titles: ReadonlyMap<string, string>): string {
  if (typeof text === 'string') return text;
  return text.map((part) => (typeof part === 'string' ? part : linkTo(part, from, titles))).join('');
}

function linkTo({ page, text }: PageLink, from: string, titles: ReadonlyMap<string, string>): string {
  const title = titles.get(page);
  if (title === undefined) throw new Error(`${from} links to ${page}, which is no page`);
  return `[${text ?? title}](${relative(from, page)}.md)`;
}

function relative(from: string, to: string): string {
  const here = from.split('/').slice(0, -1);
  const there = to.split('/');
  let same = 0;
  while (same < here.length && same < there.length - 1 && here[same] === there[same]) same += 1;
  return [...here.slice(same).map(() => '..'), ...there.slice(same)].join('/');
}
