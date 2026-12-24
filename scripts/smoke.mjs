/**
 * Plays the built game in headless Chromium at phone size with real taps, several times faster
 * than normal, and fails on any page or console error. Seven players at once: someone new, from
 * the first launch through stage 1, its summary and a first upgrade; someone half way through the
 * campaign who plays a sprint; someone who wins the last stage and sets a best in endless; someone
 * who switches every setting off; someone who buys help for one run in the store; debug links to a boss and to endless, plus browsers that refuse
 * to store anything; and someone who loses the connection, plays on without, gets a new version and
 * uses the back button. `npm run career` plays whole campaigns. Needs `npm run build` first and Playwright installed globally (NODE_PATH).
 */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeWorker } from '../offline/plugin.mjs';
import { FAST_FRAME_MS, SAVE_KEY, VIEW, arrive, check, openGame, readSave, root, tap } from './lib/browser.mjs';
import { servePages } from './lib/pages.mjs';
import { buildPilot, goToGarage, playRun, startMode, takeNewestCar } from './lib/pilot.mjs';

const { errors, url, launch, openPage, close } = await openGame();
const UNSEEN_FRAMES = 5;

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

/** Somebody at the last stage: wins the campaign, changes cars and sets a best in endless. */
async function finishCampaign(browser) {
  const all = (tracks) => Object.fromEntries(tracks.map((track) => [track, 5]));
  const carLevels = { nomad: all(['weapon', 'armor', 'speed', 'special']) };
  const sharedLevels = all(['start_squad', 'squad_cap', 'rerolls', 'scrap_income']);
  const save = { version: 1, scrap: 10, cleared: 9, car: 'mule', started: true, carLevels, sharedLevels };
  const pilot = await buildPilot();
  const page = await openPage(browser, 'seed=3&quality=0', `${pilot}\nif (localStorage.length === 0) localStorage.setItem('${SAVE_KEY}', '${JSON.stringify(save)}');`);
  await arrive(page, 'Garage');
  await takeNewestCar(page);
  await tap(page, 'Drive', 2);
  const last = await playRun(page, await readSave(page), 2, 1);
  check(last.result.won && last.save.cleared === 10, `The Overlord won: ${JSON.stringify(last.result)}`);
  await goToGarage(page);
  await startMode(page, 'Endless');
  const endless = await playRun(page, last.save, 1, 1);
  check(endless.save.bests.endless === endless.result.score && endless.result.bossLeft !== undefined, 'No best in endless');
  await page.context().close();
  return endless.result;
}

/** Someone stuck at stage 7: buys help in the store, gets it for one run, and the next one starts without. */
async function shop(browser) {
  const save = { version: 1, scrap: 600, cleared: 6, car: 'mule', started: true };
  const page = await openPage(browser, 'seed=3', `if (localStorage.length === 0) localStorage.setItem('${SAVE_KEY}', '${JSON.stringify(save)}');`);
  const run = () =>
    page.evaluate(() => {
      const { run } = window.__game.scene.getScene('Run');
      return { powers: [...run.powers.owned], rerolls: run.rerollsLeft, stage: run.mode.stage, squad: run.squad.count };
    });
  await arrive(page, 'Garage');
  await tap(page, 'Store');
  await arrive(page, 'Store');
  await tap(page, 'Starting power');
  await tap(page, 'Tesla Coil');
  await tap(page, 'Take it');
  await tap(page, 'Extra rerolls');
  await tap(page, 'Head start');
  check((await readSave(page)).scrap === 600, 'The store took scrap before the run');
  // Too dear on top of the rest: nothing may change.
  await tap(page, 'Supply order');
  await tap(page, 'Drive, 500 scrap', 2);
  await arrive(page, 'Run');
  const paid = (await readSave(page)).scrap;
  const first = await run();
  check(paid === 100, `600 scrap became ${paid} for 500`);
  check(first.stage === 7 && first.powers.join() === 'tesla_coil' && first.rerolls === 2 && first.squad >= 11, `Not in the run: ${JSON.stringify(first)}`);

  await tap(page, 'ui_pause');
  await tap(page, 'Restart');
  await tap(page, 'Start again');
  await page.waitForTimeout(600);
  await arrive(page, 'Run');
  const second = await run();
  const after = (await readSave(page)).scrap;
  check(second.stage === 7 && second.powers.length === 0 && second.rerolls === 0, `Bought things came back: ${JSON.stringify(second)}`);
  check(after >= paid && after < paid + 20, `Starting again changed ${paid} scrap to ${after}`);

  // After a loss the summary leads back to the store, where the last basket is kept as far as the scrap goes.
  await page.evaluate(() => window.__game.scene.getScene('Run').run.car.damage(1e9));
  await page.waitForFunction(() => window.__game.scene.getScene('Run').phase === 'over' && window.__game.scene.getScene('Run').panelInMs === null);
  await page.waitForTimeout(600);
  await tap(page, 'Store');
  await arrive(page, 'Store');
  await tap(page, 'Drive, 100 scrap');
  await arrive(page, 'Run');
  const third = await run();
  check(third.rerolls === 2 && third.powers.length === 0, `The last basket was forgotten: ${JSON.stringify(third)}`);
  check((await readSave(page)).scrap === after - 100, 'The second basket was not paid once');
  await page.context().close();
}

/** Switches a setting by the words beside it; the settings must be open. */
async function flip(page, words) {
  const find = () =>
    page.evaluate((wanted) => {
      const seek = (list) => list.flatMap((object) => (object.text === wanted ? [object] : seek(object.list ?? [])));
      const [label] = seek(window.__game.scene.getScene('Run').children.list);
      const canvas = document.querySelector('canvas').getBoundingClientRect();
      return label === undefined ? null : canvas.top + label.getWorldTransformMatrix().ty * (canvas.width / 720);
    }, words);
  // The panel may still be on its way.
  let y = await find();
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(60);
    const before = y;
    y = await find();
    if (y !== null && before !== null && Math.abs(y - before) < 0.5) break;
  }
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

/** On a copy of the live site: a bad first load, then no connection at all, then a new version. */
async function loseConnection(browser) {
  const pages = await servePages(`${root}/dist`);
  const newer = mkdtempSync(join(tmpdir(), 'gun-and-run-'));
  try {
    cpSync(`${root}/dist`, newer, { recursive: true });
    writeFileSync(`${newer}/index.html`, readFileSync(`${newer}/index.html`, 'utf8').replace('<title>', '<title>New '));
    writeWorker(newer);

    const page = await openPage(browser, 'seed=2', undefined, undefined, pages.url);
    await arrive(page, 'Run');
    const has = async (what) => {
      for (let i = 0; i < 120; i++) {
        if (await page.evaluate(async (key) => (await navigator.serviceWorker.getRegistration())?.[key]?.state !== undefined, what)) return;
        await page.waitForTimeout(250);
      }
      throw new Error(`No ${what} version of the game was kept`);
    };
    await has('active');
    pages.down = true;
    await page.context().setOffline(true);
    await page.reload();
    await arrive(page, 'Run');
    await page.touchscreen.tap(VIEW.width / 2, VIEW.height * 0.9);
    await page.waitForFunction(() => window.__game.scene.getScene('Run').run.timeMs > 1500);
    await page.goBack();
    await page.waitForFunction(() => window.__game.scene.getScene('Run').phase === 'paused');
    await tap(page, 'Leave for the garage');
    await tap(page, 'Leave');
    await arrive(page, 'Garage');
    // Needs all three road looks, which nothing has shown so far.
    await tap(page, 'Stages');
    await arrive(page, 'Map');
    await page.goBack();
    await arrive(page, 'Garage');

    pages.down = false;
    pages.folder = newer;
    await page.context().setOffline(false);
    await page.reload();
    await arrive(page, 'Garage');
    check((await page.title()) === 'Gun and Run', 'The new version came in the middle of a launch');
    await has('waiting');
    await page.reload();
    await page.waitForFunction(() => document.title.startsWith('New ') && window.__game?.scene.isActive('Garage'), undefined, { timeout: 20_000 });
    const kept = await page.evaluate(() => caches.keys());
    check(kept.length === 1, `Old versions stay behind: ${kept.join(', ')}`);
    await page.context().close();
  } finally {
    rmSync(newer, { recursive: true, force: true });
    await pages.close();
  }

  // A picture that can't be had at first.
  const poor = await browser.newContext({ viewport: VIEW, serviceWorkers: 'block' });
  const page = await poor.newPage();
  await page.route('**/menu.webp', (route) => route.abort());
  await page.goto(`${url}?debug=1&seed=2`);
  await page.getByText('Try again').waitFor();
  await page.unroute('**/menu.webp');
  await page.getByText('Try again').click();
  await arrive(page, 'Run');
  await poor.close();
}

const named = (name, play) => launch().then(play).catch((e) => void errors.push(`${name}: ${e.message}`));
let stage;
let sprint;
let endless;
try {
  await Promise.all([
    named('new player', async (browser) => void (stage = await playAsNew(browser))),
    named('sprint', async (browser) => void (sprint = await playSprint(browser))),
    named('links', followLinks),
    named('settings', trySettings),
    named('store', shop),
    named('connection', loseConnection),
    named('campaign end', async (browser) => void (endless = await finishCampaign(browser))),
  ]);
} finally {
  await close();
}

if (errors.length > 0) {
  console.error(`Smoke test failed:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(
  `Smoke test passed: first launch, stage 1 (+${stage.scrap} scrap), unlocks, an upgrade and stage 2; a sprint (score ${sprint.score}, ${sprint.linesBroken} barricades) and restart; the end of the campaign and endless by touch (${endless.score} m); a boss, no storage and an old save; the store; sound, and every setting on and off; offline, a new version, the back button and a failed download.`,
);
