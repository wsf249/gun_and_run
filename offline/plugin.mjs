import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = fileURLToPath(new URL('./sw.js', import.meta.url));
/** Not needed to play: maps and notes for developers, licences, the sprite gallery, the picture for shared links. */
const LEFT_OUT = /\.(map|md|txt)$|(^|\/)\.|GalleryScene|share\.png$|^sw\.js$/;

const sha256 = (data) => createHash('sha256').update(data);

/** Writes `sw.js` into a folder with a finished game, with the list of everything in it. */
export function writeWorker(folder) {
  const files = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .filter((path) => !LEFT_OUT.test(path))
    .sort()
    .map((path) => [path, `sha256-${sha256(readFileSync(join(folder, path))).digest('base64')}`]);
  const source = readFileSync(SOURCE, 'utf8');
  const list = JSON.stringify(files);
  const version = sha256(source + list).digest('hex').slice(0, 12);
  writeFileSync(join(folder, 'sw.js'), source.replace('__VERSION__', version).replace('__FILES__', list));
}

/**
 * Vite plugin: makes every build playable without a connection.
 * @returns {import('vite').Plugin}
 */
export function offline() {
  let folder = '';
  return {
    name: 'offline',
    apply: 'build',
    configResolved(config) {
      folder = resolve(config.root, config.build.outDir);
    },
    /** Last of all, when the files from `public/` are there too. */
    closeBundle: { order: 'post', handler: () => writeWorker(folder) },
  };
}
