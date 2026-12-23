/**
 * Plays the built game in headless Chromium at phone size and fails on any page or console error:
 * a few seconds of the classic game, then at several times normal speed one whole sprint, a stage
 * started from the title, a boss fight won, and a minute of endless. Needs `npm run build` first and Playwright installed globally (NODE_PATH).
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
const VIEW = { width: 390, height: 844 };
/** Close to the longest frame a sprint plays without skipping, so a minute passes in seconds. */
const FAST_FRAME_MS = 95;

async function openPage() {
  const page = await browser.newPage({ viewport: VIEW, hasTouch: true });
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console error: ${m.text()}`);
  });
  page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));
  return page;
}

const sceneActive = (page, key) =>
  page.waitForFunction((k) => window.__game?.scene.isActive(k), key, { timeout: 15_000 });

async function playClassic() {
  const page = await openPage();
  await page.goto(`${url}?debug=1&seed=1`);
  await sceneActive(page, 'Title');
  await page.keyboard.press('Enter');
  await sceneActive(page, 'Game');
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
  await page.close();
}

/** Every frame counts as a long one, so runs go by several times faster. */
async function openFastPage() {
  const page = await openPage();
  await page.addInitScript((frameMs) => {
    const real = window.requestAnimationFrame.bind(window);
    let now = performance.now();
    window.requestAnimationFrame = (callback) => real(() => callback((now += frameMs)));
  }, FAST_FRAME_MS);
  return page;
}

async function playSprint() {
  const page = await openFastPage();
  await page.goto(`${url}?debug=1&seed=5`);
  await sceneActive(page, 'Title');
  await page.mouse.click(VIEW.width / 2, 107);
  await sceneActive(page, 'Run');

  const read = () =>
    page.evaluate(() => {
      const { phase, panelInMs, run, steering } = window.__game.scene.getScene('Run');
      const gates = run.gates.list.find((pair) => pair.taken === null);
      const worth = ({ base }) => (base.op === 'add' ? base.amount : base.op === 'times' ? 99 : -99);
      const gateX = gates === undefined || worth(gates.left) > worth(gates.right) ? -150 : 150;
      return {
        phase,
        panelOpen: panelInMs === null,
        timeMs: run.timeMs,
        result: run.result,
        /** Go for a crate, else for the better gate. */
        drag: (run.crates.list.find((crate) => crate.z > 80)?.x ?? gateX) - steering.targetX,
      };
    });
  const start = { x: VIEW.width / 2, y: VIEW.height * 0.9 };
  let drafts = 0;
  let state = await read();
  for (let i = 0; !(state.phase === 'over' && state.panelOpen); i++) {
    if (i > 2000) throw new Error(`Sprint never finished: ${JSON.stringify(state)}`);
    if (state.phase === 'draft' && state.panelOpen) {
      drafts += 1;
      await page.mouse.click(start.x, VIEW.height / 2);
    } else if (state.phase === 'playing') {
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      const pixels = Math.max(-150, Math.min(150, (state.drag * VIEW.width) / 720 / 1.25));
      await page.mouse.move(start.x + pixels, start.y, { steps: 2 });
      await page.mouse.up();
    }
    await page.waitForTimeout(30);
    state = await read();
  }
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem('gun-and-run-meta-v1')).sprint.bestScore,
  );
  const { score, reason, linesBroken } = state.result;
  if (reason !== 'finished' || drafts === 0) throw new Error(`Sprint fell short: ${reason}, ${drafts} drafts`);
  if (saved !== score) throw new Error(`Best score not saved: ${saved}, run ${score}`);
  await page.mouse.click(start.x, VIEW.height * 0.7);
  await page.waitForFunction(() => {
    const scene = window.__game.scene.getScene('Run');
    return scene.phase === 'playing' && scene.run.timeMs > 500 && scene.run.timeMs < 20_000;
  });
  await page.close();
  return { score, linesBroken, drafts };
}

const runState = (page) =>
  page.evaluate(() => {
    const { phase, panelInMs, run } = window.__game.scene.getScene('Run');
    return { phase, panelOpen: panelInMs === null, mode: run.mode.id, stage: run.mode.stage, metres: run.metres, bosses: run.stats.bossesBeaten, result: run.result };
  });

/** Steers nowhere and takes the middle card, until `done` says so. */
async function sitThrough(page, done) {
  for (let i = 0; i < 1500; i++) {
    const state = await runState(page);
    if (done(state)) return state;
    if (state.phase === 'draft' && state.panelOpen) await page.mouse.click(VIEW.width / 2, VIEW.height / 2);
    await page.waitForTimeout(40);
  }
  throw new Error(`Still waiting: ${JSON.stringify(await runState(page))}`);
}

async function playStage() {
  const page = await openFastPage();
  await page.goto(`${url}?debug=1&seed=2`);
  await sceneActive(page, 'Title');
  await page.mouse.click(VIEW.width * 0.38, 144);
  await sceneActive(page, 'Run');
  const state = await sitThrough(page, ({ metres }) => metres > 60);
  if (state.mode !== 'campaign' || state.stage !== 1) throw new Error(`Title started ${JSON.stringify(state)}`);
  await page.close();
}

async function beatBoss() {
  const page = await openFastPage();
  await page.goto(`${url}?debug=1&seed=2&boss=plow&god=1`);
  await sceneActive(page, 'Run');
  const state = await sitThrough(page, ({ phase, panelOpen }) => phase === 'over' && panelOpen);
  if (!state.result.won || state.bosses !== 1) throw new Error(`Boss not beaten: ${JSON.stringify(state)}`);
  await page.close();
}

async function playEndless() {
  const page = await openFastPage();
  await page.goto(`${url}?debug=1&seed=2&play=endless&god=1&t=55`);
  await sceneActive(page, 'Run');
  await sitThrough(page, ({ bosses }) => bosses > 0);
  await page.close();
}

let sprint;
try {
  await playClassic();
  sprint = await playSprint();
  await Promise.all([playStage(), beatBoss(), playEndless()]);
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
console.log(
  `Smoke test passed: classic run and pause, then a full sprint (score ${sprint.score}, ${sprint.linesBroken} barricades, ${sprint.drafts} drafts) and restart, a stage, a boss and endless.`,
);
