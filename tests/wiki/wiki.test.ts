import { describe, expect, it } from 'vitest';
import reviewed from '../../docs/wiki/reviewed.json';
import { WATCH, check, checkImages, checkRules, render, wikiFor, type Reviewed } from '../../tools/wiki/game';

const below = <T>(folder: string, files: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(files).map(([path, value]) => [path.replace(folder, ''), value]));
const current = below('../../docs/wiki/', import.meta.glob<string>('../../docs/wiki/**/*.md', { query: '?raw', import: 'default', eager: true }));
const sources = below('../../src/', import.meta.glob<string>(['../../src/sim/run/**/*.ts', '../../src/save/progress.ts'], { query: '?raw', import: 'default', eager: true }));
const images = Object.keys(below('../../docs/wiki/', import.meta.glob('../../docs/wiki/images/**')));

const wiki = wikiFor(current, reviewed as Reviewed);
const { files, problems } = render(wiki, current);
const said = (all: readonly { readonly file: string; readonly what: string }[]): string[] => all.map(({ file, what }) => `${file} ${what}`);

describe('docs/wiki', () => {
  // A checkout on Windows may have other line endings.
  it.each(Object.keys(files))('%s says what the game does', (file) => {
    const now = current[file]?.replaceAll('\r\n', '\n');
    expect(now, `docs/wiki/${file} is ${now === undefined ? 'missing' : 'out of date'}: run \`npm run wiki\` and commit the result`).toBe(files[file]);
  });

  it('has nothing else wrong with it', () => {
    expect(said([...problems, ...check(wiki, current)])).toEqual([]);
  });

  it('still describes the rules as they are, and leaves none out', () => {
    expect(said(checkRules(wiki.pages, WATCH, reviewed as Reviewed, sources))).toEqual([]);
  });

  it('has every picture it shows', () => {
    expect(said(checkImages(wiki.pages, images))).toEqual([]);
  });
});
