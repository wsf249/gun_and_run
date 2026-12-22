/**
 * Plays the built game for a few seconds in headless Chromium at phone size and fails on any page
 * or console error. Needs `npm run build` first and Playwright installed globally (NODE_PATH).
 */
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
if (!existsSync(`${root}/dist/index.html`)) {
  console.error('No dist/ found. Run `npm run build` first.');
  process.exit(1);
}

const { chromium } = createRequire(import.meta.url)('playwright');

const errors = [];
const server = await preview({ root, logLevel: 'error', preview: { port: 0, host: '127.0.0.1' } });
const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
const browser = await chromium.launch();

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console error: ${m.text()}`);
  });
  page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));

  const sceneActive = (key) =>
    page.waitForFunction((k) => window.__game?.scene.isActive(k), key, { timeout: 15_000 });

  await page.goto(`${url}?debug=1&seed=1`);
  await sceneActive('Title');
  await page.keyboard.press('Enter');
  await sceneActive('Game');
  // Long enough to shoot, hit enemies and reuse some bullets.
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(700);
  await page.keyboard.up('ArrowRight');
  await page.waitForFunction(
    () => window.__game.scene.getScene('Game').run.context.clock.nowMs > 5000,
    undefined,
    { timeout: 20_000 },
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
} catch (e) {
  errors.push(e.message);
} finally {
  await browser.close();
  await server.close();
}

if (errors.length > 0) {
  console.error(`Smoke test failed:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log('Smoke test passed: title, run and pause without errors.');
