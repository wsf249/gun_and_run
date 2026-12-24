import { describe, expect, it } from 'vitest';
import { link, say, type PageRecord } from '../../tools/wiki/core/page';
import { check, render, type Files, type Wiki } from '../../tools/wiki/core/site';

const page = (path: string, title: string, more: Partial<PageRecord> = {}): PageRecord => ({
  id: path.split('/').pop()!, kind: 'thing', path, title, summary: `${title} is 1 thing.`,
  fields: [], notes: [], tables: [], links: [link('README', 'Index')], categories: [], ...more,
});
const wiki: Wiki = {
  pages: [
    page('README', 'Index', { links: [], summary: say`See ${link('things/anvil')}.` }),
    page('things/anvil', 'Anvil', { fields: [{ name: 'weight', label: 'Weight', value: '9 kg' }], tables: [{ heading: 'Levels', head: ['Level', '1'], rows: [['A|B', '2']] }] }),
  ],
  facts: { weight: '9 kg' },
  banned: [{ words: /secret/i, why: 'tells the secret' }],
};
const fresh = render(wiki, {}).files;
const ANVIL = 'things/anvil.md';
const withTips = (tips: string): Files => ({ ...fresh, [ANVIL]: fresh[ANVIL]!.replace('<!-- wiki:begin thing.anvil.foot', (foot) => `${tips}\n\n${foot}`) });
const wrong = (files: Files): string[] => [...render(wiki, files).problems, ...check(wiki, files)].map(({ file, what }) => `${file} ${what}`);

describe('writing the wiki', () => {
  it('makes missing pages, with links that work and nothing wrong', () => {
    expect(Object.keys(fresh)).toEqual(['README.md', ANVIL]);
    expect(fresh['README.md']).toContain('See [Anvil](things/anvil.md).');
    expect(fresh[ANVIL]).toContain('[Index](../README.md)');
    expect(fresh[ANVIL]).toContain('| A\\|B | 2 |');
    expect(wrong(fresh)).toEqual([]);
  });

  it('changes only what is between the markers', () => {
    const tips = '## Tips\n\nDrop it from high up.  \nTwice, for $& and $1.';
    const files = withTips(tips);
    const stale = { ...files, [ANVIL]: files[ANVIL]!.replace('9 kg', '8 kg') };
    expect(render(wiki, stale).files).toEqual(files);
    expect(render(wiki, files).files[ANVIL]).toContain(tips);
  });

  it('takes Windows line endings for the same page', () => {
    expect(render(wiki, { ...fresh, [ANVIL]: fresh[ANVIL]!.replaceAll('\n', '\r\n') }).files).toEqual(fresh);
  });

  it('fills facts in handwritten text', () => {
    const files = withTips('It weighs <!-- fact:weight -->8 kg<!-- /fact -->.');
    const { files: filled } = render(wiki, files);
    expect(filled[ANVIL]).toContain('<!-- fact:weight -->9 kg<!-- /fact -->');
    expect(wrong(filled)).toEqual([]);
  });

  it('keeps a page nobody asks for, and one whose markers are broken, and says so', () => {
    const lost = { ...fresh, 'things/hammer.md': '# Hammer\n' };
    expect(render(wiki, lost).files['things/hammer.md']).toBe('# Hammer\n');
    expect(wrong(lost)).toEqual([expect.stringContaining('things/hammer.md is about something that no longer exists')]);
    const broken = { ...fresh, [ANVIL]: fresh[ANVIL]!.replace('<!-- wiki:end -->', '') };
    expect(render(wiki, broken).files).toEqual(broken);
    expect(wrong(broken)[0]).toContain('things/anvil.md has');
  });
});

describe('checking the wiki', () => {
  it.each([
    ['a typed number', 'It weighs 9 kg.', 'has a typed number'],
    ['an unknown fact', '<!-- fact:height -->tall<!-- /fact -->', 'uses the fact "height"'],
    ['half a fact', '<!-- fact:weight -->heavy', 'has a fact without its other half'],
    ['a broken link', '[Hammer](hammer.md)', 'links to hammer.md'],
    ['a link to a folder', '[All](../things/)', 'links to ../things/'],
    ['banned words', 'The Secret is out.', 'tells the secret'],
  ])('finds %s', (_, tips, what) => {
    expect(wrong(withTips(tips)).join('\n')).toContain(`${ANVIL} ${what}`);
  });

  it('allows numbered lists, and numbers in addresses', () => {
    expect(wrong(withTips('1. [Look](https://example.org/2)\n2. Leap'))).toEqual([]);
  });

  it.each([
    ['Anvil #2', 'has "#" in its title'],
    ['index', 'has the same title as README.md'],
  ])('refuses the title %s', (title, what) => {
    const other = { ...wiki, pages: [wiki.pages[0]!, page('things/anvil', title)] };
    expect(check(other, render(other, {}).files).map((problem) => problem.what).join('\n')).toContain(what);
  });
});

describe('tools/wiki/core', () => {
  const sources = import.meta.glob<string>('../../tools/wiki/core/**/*.ts', { query: '?raw', import: 'default', eager: true });

  it.each(Object.keys(sources))('%s knows nothing about this game', (file) => {
    const imports = [...sources[file]!.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g)].map(([, from]) => from!);
    expect(imports.filter((from) => !/^\.\/[^.]+$/.test(from))).toEqual([]);
  });
});
