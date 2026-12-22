/** Plays many headless sprints with each bot and prints a table: `npm run balance -- 300`. */
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const seeds = Number(process.argv[2] ?? 300);
if (!Number.isInteger(seeds) || seeds < 1) {
  console.error('Usage: npm run balance -- [seeds per bot]');
  process.exit(1);
}

const root = fileURLToPath(new URL('..', import.meta.url));
const result = await build({
  root,
  logLevel: 'error',
  publicDir: false,
  build: { ssr: 'tools/balance/report.ts', write: false },
});
const { code } = result.output[0];
const { balanceReport } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
console.log(balanceReport(seeds));
