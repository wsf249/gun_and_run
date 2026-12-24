/** Brings `docs/wiki/` up to date with the game's own tables: `npm run wiki`. Never deletes a page. */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const folder = join(root, 'docs/wiki');

const result = await build({
  root,
  logLevel: 'error',
  publicDir: false,
  build: { ssr: 'tools/wiki/game/index.ts', write: false },
});
const { wiki, render, check } = await import(`data:text/javascript;base64,${Buffer.from(result.output[0].code).toString('base64')}`);

await mkdir(folder, { recursive: true });
const current = {};
for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
  const path = join(entry.parentPath, entry.name);
  current[relative(folder, path).split(sep).join('/')] = await readFile(path, 'utf8');
}

const { files, problems } = render(wiki, current);
let written = 0;
for (const [file, text] of Object.entries(files)) {
  if (current[file]?.replaceAll('\r\n', '\n') === text) continue;
  const path = join(folder, file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
  console.log(`${current[file] === undefined ? 'New' : 'Updated'}: docs/wiki/${file}`);
  written += 1;
}
console.log(`${Object.keys(files).length} pages, ${written} written.`);

const wrong = [...problems, ...check(wiki, files)];
for (const { file, what } of wrong) console.error(`docs/wiki/${file} ${what}`);
if (wrong.length > 0) process.exitCode = 1;
