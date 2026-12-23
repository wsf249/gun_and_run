/**
 * Plays the built game in headless Chromium at phone size with real taps, several times faster
 * than normal, and fails on any page or console error. Four players at once: someone new, from
 * the first launch through stage 1, its summary and a first upgrade; someone half way through the
 * campaign who plays a sprint; someone who switches every setting off; and debug links to a boss and
 * to endless, plus browsers that refuse to store anything. Needs `npm run build` first and Playwright installed globally (NODE_PATH).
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
/** One each, as pages of the same browser would queue up to be drawn. */
const browsers = [];
async function launch() {
  const browser = await chromium.launch();
  browsers.push(browser);
  return browser;
}
const VIEW = { width: 390, height: 844 };
/** Close to the longest frame a run plays without skipping, so a minute passes in seconds. */
const FAST_FRAME_MS = 95;
const UNSEEN_FRAMES = 5;
const SAVE_KEY = 'gun-and-run-save';

function check(ok, words) {
  if (!ok) throw new Error(words);
}

/** Every frame counts as a long one. `prepare` runs in the page before the game does. */
async function openPage(browser, query, prepare) {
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
  if (prepare !== undefined) await page.addInitScript(prepare);
  await page.goto(`${url}?debug=1&${query}`);
  return page;
}

/** Waits until a scene is there and its doors have opened. */
async function arrive(page, key) {
  await page.waitForFunction((k) => window.__game?.scene.isActive(k), key, { timeout: 20_000 });
  await page.waitForTimeout(400);
}

/** Where on the page the topmost button with these words or this icon is; `null` if there is none. */
async function place(page, label) {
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

async function tap(page, label, times = 1) {
  let at = await place(page, label);
  for (let i = 0; at === null && i < 50; i++) {
    await page.waitForTimeout(100);
    at = await place(page, label);
  }
  check(at !== null, `There is no "${label}" to tap`);
  for (let i = 0; i < times; i++) await page.touchscreen.tap(at.x, at.y);
  await page.waitForTimeout(150);
}

const readSave = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SAVE_KEY);

const readRun = (page) =>
  page.evaluate(() => {
    const { phase, panelInMs, run, steering } = window.__game.scene.getScene('Run');
    const gates = run.gates.list.find((pair) => pair.taken === null);
    const worth = ({ base }) => (base.op === 'add' ? base.amount : base.op === 'times' ? 99 : -99);
    const gateX = gates === undefined || worth(gates.left) > worth(gates.right) ? -150 : 150;
    return {
      phase,
      panelOpen: panelInMs === null,
      mode: run.mode.id,
      stage: run.mode.stage,
      timeMs: run.timeMs,
      scrap: run.scrap,
      bosses: run.stats.bossesBeaten,
      cards: run.cards !== null,
      result: run.result,
      /** Go for a crate, else for the better gate. */
      drag: (run.crates.list.find((crate) => crate.z > 80)?.x ?? gateX) - steering.targetX,
    };
  });

/** Lets the run go on for a few frames without drawing them: most of the time here goes into drawing. */
const hurry = (page) =>
  page.evaluate(
    ([frames, frameMs]) => {
      const scene = window.__game.scene.getScene('Run');
      for (let i = 0; i < frames && scene.phase === 'playing'; i++) scene.play(frameMs);
    },
    [UNSEEN_FRAMES, FAST_FRAME_MS],
  );

/** Steers with the mouse, which the game treats like a thumb, and picks cards, until `done`. */
async function drive(page, done) {
  const thumb = { x: VIEW.width / 2, y: VIEW.height * 0.9 };
  for (let i = 0; i < 2500; i++) {
    const state = await readRun(page);
    if (done(state)) return state;
    if (state.phase === 'draft' && state.panelOpen && state.cards) {
      await page.touchscreen.tap(thumb.x, VIEW.height / 2);
    } else if (state.phase === 'playing' && Math.abs(state.drag) > 20) {
      await page.mouse.move(thumb.x, thumb.y);
      await page.mouse.down();
      const pixels = Math.max(-150, Math.min(150, (state.drag * VIEW.width) / 720 / 1.25));
      await page.mouse.move(thumb.x + pixels, thumb.y, { steps: 2 });
      await page.mouse.up();
    }
    await hurry(page);
    await page.waitForTimeout(20);
  }
  throw new Error(`Still waiting: ${JSON.stringify(await readRun(page))}`);
}

const finished = ({ phase, panelOpen }) => phase === 'over' && panelOpen;

/** First launch, stage 1, what it opens, an upgrade, stage 2, and out again. */
async function playAsNew(browser) {
  const page = await openPage(browser, 'seed=2');
  await arrive(page, 'Run');
  const { stage, mode } = await readRun(page);
  check(mode === 'campaign' && stage === 1, `The first launch opened ${mode} ${stage}`);
  const { result } = await drive(page, finished);
  check(result.won, 'Stage 1 was lost');
  // It takes no taps in its first moment.
  await page.waitForTimeout(600);
  await tap(page, 'What else?');
  await page.waitForTimeout(500);
  await tap(page, 'Nice!');
  const won = await readSave(page);
  check(won.cleared === 1 && won.scrap === result.scrap, `Stage 1 was not saved: ${JSON.stringify(won)}`);

  await page.waitForTimeout(500);
  await tap(page, 'Upgrades', 3);
  await arrive(page, 'Upgrades');
  await tap(page, '50');
  const bought = await readSave(page);
  check(bought.carLevels.rustbucket.weapon === 1 && bought.scrap === won.scrap - 50, `Nothing was bought: ${JSON.stringify(bought)}`);
  await tap(page, 'ui_back', 2);
  await arrive(page, 'Garage');

  await page.reload();
  await arrive(page, 'Garage');
  await tap(page, 'Drive', 2);
  await arrive(page, 'Run');
  const second = await drive(page, ({ scrap, phase }) => scrap >= 5 && phase === 'playing');
  check(second.stage === 2, `Drive led to stage ${second.stage}`);
  // Closing the page now must not cost the player anything.
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  const paid = (await readSave(page)).scrap - bought.scrap;
  check(paid >= 5, `Only ${paid} scrap kept from a run cut short`);
  await tap(page, 'Leave for the garage');
  await page.waitForTimeout(300);
  await tap(page, 'Leave');
  await arrive(page, 'Garage');
  await page.context().close();
  return result;
}

/** From the garage through a whole sprint and straight into the next. */
async function playSprint(browser) {
  const page = await openPage(browser, 'seed=5&save=stage7');
  await arrive(page, 'Garage');
  await tap(page, 'Sprint');
  await tap(page, 'Drive');
  await arrive(page, 'Run');
  const { result } = await drive(page, finished);
  check(result.mode === 'sprint' && result.reason === 'finished', `The sprint ended: ${result.reason}`);
  await page.waitForTimeout(600);
  await tap(page, 'Play again');
  await page.waitForFunction(() => {
    const { phase, run } = window.__game.scene.getScene('Run');
    return phase === 'playing' && run.timeMs > 500 && run.timeMs < 20_000;
  });
  check((await page.evaluate(() => localStorage.length)) === 0, 'A debug link wrote to the save');
  await page.context().close();
  return result;
}

/** Switches a setting by the words beside it; the settings must be open. */
async function flip(page, words) {
  const y = await page.evaluate((wanted) => {
    const seek = (list) => list.flatMap((object) => (object.text === wanted ? [object] : seek(object.list ?? [])));
    const [label] = seek(window.__game.scene.getScene('Run').children.list);
    const canvas = document.querySelector('canvas').getBoundingClientRect();
    return label === undefined ? null : canvas.top + label.getWorldTransformMatrix().ty * (canvas.width / 720);
  }, words);
  check(y !== null, `There is no setting "${words}"`);
  await page.touchscreen.tap((562 / 720) * VIEW.width, y);
  await page.waitForTimeout(60);
}

/** Fights an elite twice, as it comes and with everything switched off, and compares what was seen and felt. */
async function trySettings(browser) {
  const page = await openPage(browser, 'seed=2&boss=fangs&god=1&squad=30', () => {
    window.buzzes = 0;
    navigator.vibrate = () => Boolean((window.buzzes += 1));
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor(...options) {
        super(...options);
        window.audio = this;
      }
    };
  });
  const fight = async () => {
    await arrive(page, 'Run');
    await page.evaluate(() => {
      window.buzzes = 0;
      const seen = (window.seen = { shake: 0, muzzles: 0, hits: 0, numbers: 0, words: 0 });
      const scene = window.__game.scene.getScene('Run');
      // As it is written, and with red and blue swapped, as the engine may keep it.
      const HIT_TINTS = [0xffd9d0, 0xd0d9ff];
      const look = () => {
        const { scrollX, scrollY } = scene.cameras.main;
        seen.shake = Math.max(seen.shake, Math.abs(scrollX), Math.abs(scrollY));
        for (const object of scene.children.list) {
          if (!object.visible || object.alpha === 0) continue;
          if (/^muzzle/.test(object.frame?.name ?? '')) seen.muzzles += 1;
          if (HIT_TINTS.includes(object.tintTopLeft)) seen.hits += 1;
          if (object.type === 'BitmapText' && object.fontSize === 26) seen.numbers += 1;
          if (object.frame?.name === 'radio') seen.words += 1;
        }
      };
      scene.events.on('postupdate', look);
      scene.events.once('shutdown', () => scene.events.off('postupdate', look));
    });
    await drive(page, finished);
    return page.evaluate(() => ({ ...window.seen, buzzes: window.buzzes }));
  };
  const on = await fight();
  for (const [what, much] of Object.entries(on)) check(much > 0, `No ${what} with everything on: ${JSON.stringify(on)}`);
  check(await page.evaluate(() => window.audio?.state === 'running' && window.audio.currentTime > 0), 'The sound never started');

  await page.reload();
  await arrive(page, 'Run');
  await tap(page, 'ui_pause');
  await page.waitForTimeout(300);
  await tap(page, 'Settings');
  await page.waitForTimeout(300);
  for (const words of ['Screen shake', 'Flashes and lightning', 'Damage numbers', 'Radio chatter', 'Vibration']) await flip(page, words);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const off = await fight();
  for (const [what, much] of Object.entries(off)) check(much === 0, `Still ${what} with everything off: ${JSON.stringify(off)}`);
  await page.context().close();
}

async function followLinks(browser) {
  const boss = await openPage(browser, 'seed=2&boss=plow&god=1');
  await arrive(boss, 'Run');
  const beaten = await drive(boss, finished);
  check(beaten.result.won && beaten.bosses === 1, `Boss not beaten: ${JSON.stringify(beaten)}`);
  await boss.context().close();

  const endless = await openPage(browser, 'seed=2&play=endless&god=1&t=55');
  await arrive(endless, 'Run');
  await drive(endless, ({ bosses }) => bosses > 0);
  await endless.context().close();

  const private_ = await openPage(browser, 'seed=2', () => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('denied', 'SecurityError');
      },
    });
  });
  await arrive(private_, 'Run');
  await tap(private_, 'ui_pause');
  await private_.waitForTimeout(300);
  await tap(private_, 'Leave for the garage');
  await private_.waitForTimeout(300);
  await tap(private_, 'Leave');
  await arrive(private_, 'Garage');
  await private_.context().close();

  const old = await openPage(browser, 'seed=2', () => localStorage.setItem('gun-and-run-meta-v1', '{"souls":900}'));
  await arrive(old, 'Garage');
  await tap(old, 'Thanks!');
  const gift = await readSave(old);
  check(gift.scrap > 0 && gift.giftToExplain === 0, `No gift for an old save: ${JSON.stringify(gift)}`);
  await old.context().close();
}

const named = (name, play) => launch().then(play).catch((e) => void errors.push(`${name}: ${e.message}`));
let stage;
let sprint;
try {
  await Promise.all([
    named('new player', async (browser) => void (stage = await playAsNew(browser))),
    named('sprint', async (browser) => void (sprint = await playSprint(browser))),
    named('links', followLinks),
    named('settings', trySettings),
  ]);
} finally {
  await Promise.all(browsers.map((browser) => browser.close()));
  await server.close();
}

if (errors.length > 0) {
  console.error(`Smoke test failed:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(
  `Smoke test passed: first launch, stage 1 (+${stage.scrap} scrap), unlocks, an upgrade and stage 2; a sprint (score ${sprint.score}, ${sprint.linesBroken} barricades) and restart; a boss, endless, no storage and an old save; sound, and every setting on and off.`,
);
