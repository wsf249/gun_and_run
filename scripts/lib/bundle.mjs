/** Loads TypeScript of the game into Node: bundled in memory, the same way as for a build. */
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));

export async function load(entry) {
  const result = await build({ root, logLevel: 'error', publicDir: false, build: { ssr: entry, write: false } });
  return import(`data:text/javascript;base64,${Buffer.from(result.output[0].code).toString('base64')}`);
}
