import { describe, expect, it } from 'vitest';
import { check, render, wiki } from '../../tools/wiki/game';

const raw = import.meta.glob<string>('../../docs/wiki/**/*.md', { query: '?raw', import: 'default', eager: true });
const current = Object.fromEntries(Object.entries(raw).map(([path, text]) => [path.replace('../../docs/wiki/', ''), text]));
const { files, problems } = render(wiki, current);

describe('docs/wiki', () => {
  // A checkout on Windows may have other line endings.
  it.each(Object.keys(files))('%s says what the game does', (file) => {
    const now = current[file]?.replaceAll('\r\n', '\n');
    expect(now, `docs/wiki/${file} is ${now === undefined ? 'missing' : 'out of date'}: run \`npm run wiki\` and commit the result`).toBe(files[file]);
  });

  it('has nothing else wrong with it', () => {
    expect([...problems, ...check(wiki, current)].map(({ file, what }) => `docs/wiki/${file} ${what}`)).toEqual([]);
  });
});
