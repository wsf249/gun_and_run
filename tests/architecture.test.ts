import { describe, expect, it } from 'vitest';

const simSources = import.meta.glob<string>('../src/sim/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const BANNED: readonly (readonly [string, RegExp])[] = [
  ['Math.random', /\bMath\s*\.\s*random\b|\bMath\s*\[/],
  ['Date', /\bDate\b/],
  ['performance', /\bperformance\b/],
  ['window', /\bwindow\b/],
  ['document', /\bdocument\b/],
  ['globalThis', /\bglobalThis\b/],
  ['localStorage', /\blocalStorage\b/],
  ['timers', /\b(setTimeout|setInterval|requestAnimationFrame|queueMicrotask)\b/],
];

const IMPORT_SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"]([^'"]+)['"]/g;

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/** The sim may only import from inside `src/sim`, so nothing can pull Phaser in second-hand. */
function escapesSim(file: string, specifier: string): boolean {
  if (!specifier.startsWith('.')) return true;
  const parts = file.split('/').slice(0, -1);
  for (const piece of specifier.split('/')) {
    if (piece === '..') parts.pop();
    else if (piece !== '.') parts.push(piece);
  }
  return !`${parts.join('/')}/`.startsWith('../src/sim/');
}

function violations(file: string, source: string): string[] {
  const code = stripComments(source);
  const found = BANNED.filter(([, pattern]) => pattern.test(code)).map(([name]) => name);
  for (const match of code.matchAll(IMPORT_SPECIFIER)) {
    if (escapesSim(file, match[1]!)) found.push(`import ${match[1]}`);
  }
  return found;
}

describe('src/sim stays free of Phaser, the browser and unseeded randomness', () => {
  it('finds the sim sources', () => {
    expect(Object.keys(simSources).length).toBeGreaterThan(0);
  });

  it.each(Object.keys(simSources))('%s', (file) => {
    expect(violations(file, simSources[file]!)).toEqual([]);
  });

  it.each([
    [`import Phaser from 'phaser';`, 'import phaser'],
    [`import { GAME_WIDTH } from '../game/constants';`, 'import ../game/constants'],
    [`const x = Math.random();`, 'Math.random'],
    [`const t = Date.now();`, 'Date'],
    [`const t = performance.now();`, 'performance'],
    [`window.alert(1);`, 'window'],
    [`document.title = 'x';`, 'document'],
  ])('would catch: %s', (source, expected) => {
    expect(violations('../src/sim/example.ts', source)).toContain(expected);
  });

  it('ignores comments and allows sibling imports', () => {
    const source = `// Date.now() is banned\nimport { Rng } from './rng';\nimport { X } from './a/../b';`;
    expect(violations('../src/sim/example.ts', source)).toEqual([]);
  });
});
