/**
 * Keeps `docs/wiki/`. Never deletes a page.
 *
 *   npm run wiki                                   writes the numbers into the pages
 *   npm run wiki -- updated <page>...              the rules changed, and so did the words
 *   npm run wiki -- still-true <page>... "<why>"   the rules changed, but the words still hold
 *   npm run wiki -- approve <page>...              the owner has said that the page is right
 *
 * A page is its path without `.md`, such as `gates` or `powers/plating`. Only the last three change
 * what is stored in `reviewed.json`.
 */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from './lib/bundle.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const folder = join(root, 'docs/wiki');

/** Every file below a folder, by its path from `base`. */
async function list(from, base) {
  const entries = await readdir(from, { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).map((entry) => relative(base, join(entry.parentPath, entry.name)).split(sep).join('/')).sort();
}
const readAll = async (base, files) => Object.fromEntries(await Promise.all(files.map(async (file) => [file, await readFile(join(base, file), 'utf8')])));

const { NOTHING_REVIEWED, REVIEWED_FILE, WATCH, approve, check, checkImages, checkRules, hasProse, printReviewed, render, reviewRules, wikiFor } =
  await load('tools/wiki/game/index.ts');

await mkdir(folder, { recursive: true });
const found = await list(folder, folder);
const current = await readAll(folder, found.filter((file) => file.endsWith('.md')));
const src = join(root, 'src');
const sources = await readAll(src, [...(await list(join(src, 'sim/run'), src)), 'save/progress.ts']);
const before = found.includes(REVIEWED_FILE) ? JSON.parse(await readFile(join(folder, REVIEWED_FILE), 'utf8')) : NOTHING_REVIEWED;

const written = (reviewed) => {
  const wiki = wikiFor(current, reviewed);
  return { wiki, ...render(wiki, current) };
};

/** What the store of reviews is after a command. The words it keeps are those with today's numbers in them. */
function review([command, ...args]) {
  if (command === undefined) return before;
  const reason = command === 'still-true' ? args.pop()?.trim() : undefined;
  const { files } = written(before);
  if (!['updated', 'still-true', 'approve'].includes(command)) throw new Error(`There is no command "${command}": use updated, still-true or approve`);
  if (args.length === 0 || (command === 'still-true' && !/\s/.test(reason ?? ''))) {
    throw new Error(command === 'still-true' ? 'Say which page, and why in a few words: still-true gates "only renamed a variable"' : `Say which page: ${command} gates`);
  }
  return args.reduce((reviewed, path) => {
    if (files[`${path}.md`] === undefined) throw new Error(`There is no page "${path}"`);
    if (command !== 'approve') return reviewRules(reviewed, path, WATCH, files, sources, reason);
    if (!hasProse(files[`${path}.md`])) throw new Error(`Nobody has written on ${path}, so there is nothing to approve`);
    console.log(`Approved: ${path}. Only the owner's own words may lead to this. If they haven't said so, take its line out of docs/wiki/${REVIEWED_FILE} and run npm run wiki`);
    return approve(reviewed, path, files);
  }, before);
}

let reviewed = before;
try {
  reviewed = review(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const { wiki, files, problems } = written(reviewed);
const all = reviewed === before ? files : { ...files, [REVIEWED_FILE]: printReviewed(reviewed) };
let count = 0;
for (const [file, text] of Object.entries(all)) {
  if (current[file]?.replaceAll('\r\n', '\n') === text) continue;
  const path = join(folder, file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
  console.log(`${found.includes(file) ? 'Updated' : 'New'}: docs/wiki/${file}`);
  count += 1;
}
console.log(`${Object.keys(files).length} pages, ${count} files written.`);

const images = found.filter((file) => file.startsWith('images/'));
const wrong = [...problems, ...check(wiki, files), ...checkImages(wiki.pages, images), ...checkRules(wiki.pages, WATCH, reviewed, sources)];
for (const { file, what } of wrong) console.error(`${file} ${what}`);
if (wrong.length > 0) process.exitCode = 1;
