/**
 * Makes every sound and lets bots play a minute of five runs through the real mixing desk in
 * headless Chromium: `npm run sound -- /some/folder`. Prints how loud, long and bright each sound
 * is and what the mix does; the folder gets a WAV of each, one of each run, and a picture of all.
 * Needs a globally installed Playwright (NODE_PATH), like the smoke test.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const folder = process.argv[2];
if (folder === undefined) {
  console.error('Usage: npm run sound -- <folder for the WAV files>');
  process.exit(1);
}
const { chromium } = createRequire(import.meta.url)('playwright');
const { output } = await build({
  root: fileURLToPath(new URL('..', import.meta.url)),
  logLevel: 'error',
  publicDir: false,
  build: { ssr: 'tools/sound/lab.ts', write: false },
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(error));
  await page.evaluate(async (code) => {
    window.lab = await import(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
  }, output[0].code);
  const run = (name) => page.evaluate((call) => window.lab[call](), name);
  mkdirSync(folder, { recursive: true });
  const write = (name, data) => writeFileSync(`${folder}/${name}`, Buffer.from(data, 'base64'));

  console.log('sound             level  loud  phone  peak  secs  middle  bus      prio voices gap');
  for (const s of await run('soundTable')) {
    console.log(
      s.id.padEnd(16), String(s.level).padStart(5), s.loudness.toFixed(1).padStart(6), s.onPhone.toFixed(1).padStart(6), s.peak.toFixed(2).padStart(5),
      s.seconds.toFixed(2).padStart(5), `${Math.round(s.center)} Hz`.padStart(8), s.bus.padEnd(8), String(s.priority).padStart(3), String(s.voices).padStart(5), String(s.gapMs).padStart(5),
    );
  }
  for (const [id, wav] of await run('soundWavs')) write(`${id}.wav`, wav);
  write('contact-sheet.png', await run('contactSheet'));
  console.log('\nrun               asked played  a sec  voices  peak  average  quiet  loudest (LUFS)');
  for (const { name, wav, asked, played, perSecond, voices, peak, average, quiet, loudest } of await run('scenes')) {
    write(`mix-${name}.wav`, wav);
    console.log(
      name.padEnd(16), String(asked).padStart(6), String(played).padStart(6), perSecond.toFixed(1).padStart(6), `${voices.mean.toFixed(1)}/${voices.most}`.padStart(7),
      peak.toFixed(2).padStart(5), average.toFixed(1).padStart(8), quiet.toFixed(1).padStart(6), loudest.toFixed(1).padStart(8),
    );
  }
} finally {
  await browser.close();
}
