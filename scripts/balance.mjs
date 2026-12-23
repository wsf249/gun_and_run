/**
 * Plays many headless runs with bots and prints tables of cars and powers: `npm run balance`.
 * `-- 5` plays five times as many for steadier numbers, `-- 1 cars` prints only the sections whose
 * title contains a word.
 */
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { build } from 'vite';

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
  const jobs = sections.flatMap(({ title, rows }, section) =>
    title.toLowerCase().includes(word.toLowerCase()) ? rows.map((_, row) => ({ section, row })) : [],
  );
  const lines = await share(jobs, { code, scale });
  sections.forEach(({ title, header }, section) => {
    const rows = jobs.flatMap((job, i) => (job.section === section ? [lines[i]] : []));
    if (rows.length > 0) console.log([title, '', header, ...rows, ''].join('\n'));
  });
}

/** Gives each thread the next job as soon as it is free. */
async function share(jobs, data) {
  const lines = [];
  // The last ones first: they are the longest.
  let next = jobs.length;
  const run = () =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: data });
      const give = () => {
        next -= 1;
        if (next >= 0) return worker.postMessage({ ...jobs[next], index: next });
        worker.terminate();
        resolve();
      };
      worker.on('message', (done) => {
        if (done !== null) lines[done.index] = done.line;
        give();
      });
      worker.on('error', reject);
    });
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, run));
  return lines;
}

async function work() {
  const sections = (await load(workerData.code)).balanceSections(workerData.scale);
  parentPort.on('message', ({ section, row, index }) =>
    parentPort.postMessage({ index, line: sections[section].rows[row]() }),
  );
  parentPort.postMessage(null);
}
