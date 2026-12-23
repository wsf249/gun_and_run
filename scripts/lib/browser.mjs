/** The built game in headless Chromium at phone size, several times faster than normal. */
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

export const root = fileURLToPath(new URL('../..', import.meta.url));
export const VIEW = { width: 390, height: 844 };
export const SAVE_KEY = 'gun-and-run-save';
/** Close to the longest frame a run plays without skipping, so a minute passes in seconds. */
export const FAST_FRAME_MS = 95;

export function check(ok, words) {
  if (!ok) throw new Error(words);
}

/** Serves `dist/`. Every page or console error of any page ends up in `errors`. */
export async function openGame() {
  if (!existsSync(`${root}/dist/index.html`)) {
    console.error('No dist/ found. Run `npm run build` first.');
    process.exit(1);
  }
  const { chromium } = createRequire(import.meta.url)('playwright');
  const server = await preview({ root, logLevel: 'error', preview: { port: 0, host: '127.0.0.1' } });
  const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
  const errors = [];
  /** One each, as pages of the same browser would queue up to be drawn. */
  const browsers = [];
  return {
    errors,
    url,
    async launch() {
      const browser = await chromium.launch();
      browsers.push(browser);
      return browser;
    },
    /** Every frame counts as a long one. `prepare` runs in the page before the game does; `from` is another server. */
    async openPage(browser, query, prepare, argument, from = url) {
      const context = await browser.newContext({ viewport: VIEW, hasTouch: true, isMobile: true });
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`page error on ${query}: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`console error on ${query}: ${m.text()}`);
      });
      page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));
      await page.addInitScript((frameMs) => {
        const real = window.requestAnimationFrame.bind(window);
        let now = performance.now();
        window.requestAnimationFrame = (callback) => real(() => callback((now += frameMs)));
      }, FAST_FRAME_MS);
      if (prepare !== undefined) await page.addInitScript(prepare, argument);
      await page.goto(`${from}?debug=1&${query}`);
      return page;
    },
    async close() {
      await Promise.all(browsers.map((browser) => browser.close()));
      await server.close();
    },
  };
}

/** Waits until a scene is there and its doors have opened. */
export async function arrive(page, key) {
  await page.waitForFunction((k) => window.__game?.scene.isActive(k), key, { timeout: 20_000 });
  await page.waitForTimeout(400);
}

/** Where on the page the topmost button with these words or this icon is; `null` if there is none. */
export async function place(page, label) {
  return page.evaluate((wanted) => {
    const found = [];
    const look = (object, depth, button) => {
      if (!object.visible) return;
      const box = object.type === 'Container' && object.input?.enabled ? object : button;
      if (box !== null && (object.text === wanted || object.frame?.name === wanted)) {
        const { tx, ty } = box.getWorldTransformMatrix();
        found.push({ depth, tx, ty });
      }
      for (const child of object.list ?? []) look(child, depth, box);
    };
    for (const scene of window.__game.scene.getScenes(true)) for (const object of scene.children.list) look(object, object.depth, null);
    const top = found.sort((a, b) => b.depth - a.depth)[0];
    if (top === undefined) return null;
    const canvas = document.querySelector('canvas').getBoundingClientRect();
    // Everything is placed on a screen 720 wide, however many pixels the canvas has.
    const size = canvas.width / 720;
    return { x: canvas.left + top.tx * size, y: canvas.top + top.ty * size };
  }, label);
}

/** Waits for it to be there and to have stopped sliding in. */
export async function tap(page, label, times = 1) {
  let at = await place(page, label);
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(100);
    const before = at;
    at = await place(page, label);
    if (at !== null && before !== null && Math.abs(at.y - before.y) < 1) break;
  }
  check(at !== null, `There is no "${label}" to tap`);
  for (let i = 0; i < times; i++) await page.touchscreen.tap(at.x, at.y);
  await page.waitForTimeout(150);
}

export const readSave = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SAVE_KEY);
