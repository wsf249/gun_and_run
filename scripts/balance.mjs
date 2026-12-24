/**
 * Plays many headless runs with bots and prints tables: `npm run balance`. `-- 5` plays five times
 * as many for steadier numbers and adds the slow sections; `-- 1 cars` prints only the sections
 * whose title contains a word, slow ones included.
 */
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { build } from 'vite';

/** Slow sections are part of the full report from this scale on. */
const DEEP_SCALE = 3;
/** Samples a thread plays before it asks for more. */
const CHUNK = 6;

const load = (code) => import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

if (isMainThread) await main();
else await work();

async function main() {
  const [scaleRaw = '1', word = ''] = process.argv.slice(2);
  const scale = Number(scaleRaw);
  if (!(scale > 0)) {
    console.error('Usage: npm run balance -- [times as many runs, such as 5 or 0.5] [word in a section title]');
    process.exit(1);
  }
  const result = await build({
    root: fileURLToPath(new URL('..', import.meta.url)),
    logLevel: 'error',
    publicDir: false,
    build: { ssr: 'tools/balance/report.ts', write: false },
  });
  const { code } = result.output[0];
  const sections = (await load(code)).balanceSections(scale);
  const wanted = ({ title, deep }) => (word === '' ? !deep || scale >= DEEP_SCALE : title.toLowerCase().includes(word.toLowerCase()));
  const jobs = sections.flatMap((s, section) =>
    !wanted(s)
      ? []
      : s.rows.flatMap(({ samples }, row) =>
          Array.from({ length: Math.ceil(samples / CHUNK) }, (_, i) => ({ section, row, from: i * CHUNK, to: Math.min(samples, (i + 1) * CHUNK) })),
        ),
  );
  const played = await share(jobs, { code, scale });
  sections.forEach(({ title, header, rows }, section) => {
    const lines = rows.flatMap((row, r) => {
      const all = jobs.flatMap((job, i) => (job.section === section && job.row === r ? played[i] : []));
      return all.length === 0 ? [] : [row.print(all)];
    });
    if (lines.length > 0) console.log([title, '', header, ...lines, ''].join('\n'));
  });
}

/** Gives each thread the next job as soon as it is free. */
async function share(jobs, data) {
  const played = [];
  let next = 0;
  const run = () =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: data });
      const give = () => {
        const index = next++;
        if (index < jobs.length) return worker.postMessage({ ...jobs[index], index });
        worker.terminate();
        resolve();
      };
      worker.on('message', (done) => {
        if (done !== null) played[done.index] = done.samples;
        give();
      });
      worker.on('error', reject);
    });
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, run));
  return played;
}

async function work() {
  const sections = (await load(workerData.code)).balanceSections(workerData.scale);
  parentPort.on('message', ({ section, row, from, to, index }) => {
    const { play } = sections[section].rows[row];
    parentPort.postMessage({ index, samples: Array.from({ length: to - from }, (_, i) => play(from + i)) });
  });
  parentPort.postMessage(null);
}
