import { describe, expect, it } from 'vitest';
import { link, say, type PageRecord } from '../../tools/wiki/core/page';
import { NOTHING_REVIEWED, approvalOf, approve, checkRules, printReviewed, reviewRules, type Reviewed, type Watch } from '../../tools/wiki/core/review';
import { check, checkImages, render, type Files, type Wiki } from '../../tools/wiki/core/site';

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
    ['a line that starts with a fact', '<!-- fact:weight -->9 kg<!-- /fact --> is heavy.', 'starts a line with a fact'],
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

describe('pictures', () => {
  const shown = page('things/anvil', 'Anvil', { image: { file: 'images/anvil.png', alt: 'An anvil', width: 120 } });

  it('stand at the top of their page', () => {
    expect(render({ ...wiki, pages: [wiki.pages[0]!, shown] }, {}).files[ANVIL]).toContain('# Anvil\n\n<img src="../images/anvil.png" width="120" alt="An anvil">\n\n');
  });

  it('must be there, and wanted', () => {
    expect(checkImages([shown], ['images/anvil.png'])).toEqual([]);
    expect(checkImages([shown], []).map(({ file }) => file)).toEqual(['images/anvil.png']);
    expect(checkImages([], ['images/anvil.png']).map(({ file }) => file)).toEqual(['images/anvil.png']);
  });
});

describe('rules that pages put into words', () => {
  const watch: Watch = { pages: { 'things/anvil': ['anvil.ts', 'iron.ts'] }, unseen: { 'types.ts': 'only types' } };
  const sources: Files = { 'anvil.ts': "drop('// 9 kg'); // ouch", 'iron.ts': 'heat();', 'types.ts': 'type A = 1;' };
  const known = reviewRules(NOTHING_REVIEWED, 'things/anvil', watch, fresh, sources);
  const flagged = (code: Files, reviewed: Reviewed = known): string[] => checkRules(wiki.pages, watch, reviewed, code).map(({ file, what }) => `${file} ${what}`);

  it('may be laid out and commented on differently', () => {
    expect(flagged(sources)).toEqual([]);
    expect(flagged({ ...sources, 'anvil.ts': "/* It\n falls. */ drop(\n  '// 9 kg'\n);" })).toEqual([]);
  });

  it('flag their page when they change, with both ways out', () => {
    const [what, ...more] = flagged({ ...sources, 'anvil.ts': "drop('// 8 kg');" });
    expect(more).toEqual([]);
    expect(what).toMatch(/^things\/anvil\.md .*: anvil\.ts\. .*updated things\/anvil`.*still-true things\/anvil/);
  });

  it('are settled by new words, or by a reason why the old ones hold', () => {
    const changed = { ...sources, 'iron.ts': 'cool();' };
    expect(() => reviewRules(known, 'things/anvil', watch, fresh, changed)).toThrow('says the same');
    expect(() => reviewRules(known, 'things/anvil', watch, { ...fresh, [ANVIL]: fresh[ANVIL]!.replaceAll('9 kg', '8 kg') }, changed)).toThrow('says the same');
    expect(flagged(changed, reviewRules(known, 'things/anvil', watch, withTips('Mind the toes.'), changed))).toEqual([]);
    const kept = reviewRules(known, 'things/anvil', watch, fresh, changed, 'nobody sees the iron');
    expect(flagged(changed, kept)).toEqual([]);
    expect(printReviewed(kept)).toContain('nobody sees the iron');
    expect(JSON.parse(printReviewed(kept))).toEqual(kept);
  });

  it('must all belong to a page or be excused', () => {
    expect(flagged({ ...sources, 'hammer.ts': '' })).toEqual([expect.stringContaining('hammer.ts is watched by no page')]);
    expect(checkRules(wiki.pages, { ...watch, unseen: {} }, known, sources).map(({ file }) => file)).toEqual(['types.ts']);
  });
});

describe('approvals', () => {
  const tips = withTips('It weighs <!-- fact:weight -->9 kg<!-- /fact -->.');
  const approved = approve(NOTHING_REVIEWED, 'things/anvil', tips);
  const now = (text: string, reviewed = approved): string => approvalOf(text, 'things/anvil', reviewed);

  it('last until a sentence changes, whatever the numbers do', () => {
    expect(now(tips[ANVIL]!, NOTHING_REVIEWED)).toBe('not reviewed');
    expect(now(tips[ANVIL]!)).toBe('approved');
    expect(now(tips[ANVIL]!.replaceAll('9 kg', '8 kg'))).toBe('approved');
    expect(now(tips[ANVIL]!.replace('It weighs', 'It has'))).toBe('changed since approved');
    expect(now(tips[ANVIL]!.replace('fact:weight', 'fact:height'))).toBe('changed since approved');
  });
});

describe('tools/wiki/core', () => {
  const sources = import.meta.glob<string>('../../tools/wiki/core/**/*.ts', { query: '?raw', import: 'default', eager: true });

  it.each(Object.keys(sources))('%s knows nothing about this game', (file) => {
    const imports = [...sources[file]!.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g)].map(([, from]) => from!);
    expect(imports.filter((from) => !/^\.\/[^.]+$/.test(from))).toEqual([]);
  });
});
