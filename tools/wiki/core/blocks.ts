/** The part of a page between `wiki:begin` and `wiki:end`, which only the generator writes. */
export interface Block {
  readonly name: string;
  readonly text: string;
}

const BLOCK = /<!-- wiki:begin (\S+) -->\n[\s\S]*?<!-- wiki:end -->/g;
const MARKER = /<!--\s*wiki:/;

/** Empty lines around the text, or GitHub would take a marker right below a table for one of its rows. */
const wrap = ({ name, text }: Block): string => `<!-- wiki:begin ${name} -->\n\n${text}\n\n<!-- wiki:end -->`;

export const newPage = (blocks: readonly Block[]): string => `${blocks.map(wrap).join('\n\n')}\n`;

/** Rewrites the blocks and leaves every other character alone. */
export function replaceBlocks(page: string, blocks: readonly Block[]): { readonly text: string; readonly problems: readonly string[] } {
  const found = [...page.matchAll(BLOCK)].map(([, name]) => name!);
  const problems = [
    ...blocks.filter(({ name }) => !found.includes(name)).map(({ name }) => `has lost its block "${name}": put the markers back, or delete the page and run it again`),
    ...found.filter((name, i) => found.indexOf(name) !== i).map((name) => `has the block "${name}" twice`),
    ...found.filter((name) => !blocks.some((block) => block.name === name)).map((name) => `has a block "${name}" that nothing fills`),
    ...(MARKER.test(outside(page)) ? ['has a wiki:begin or wiki:end without its other half'] : []),
  ];
  if (problems.length > 0) return { text: page, problems };
  return { text: page.replace(BLOCK, (_, name: string) => wrap(blocks.find((block) => block.name === name)!)), problems };
}

/** What people wrote. */
export const outside = (page: string): string => page.replace(BLOCK, '');

/** Applies a change to what people wrote only. */
export function changeOutside(page: string, change: (words: string) => string): string {
  let out = '';
  let from = 0;
  for (const match of page.matchAll(BLOCK)) {
    out += change(page.slice(from, match.index)) + match[0];
    from = match.index + match[0].length;
  }
  return out + change(page.slice(from));
}
