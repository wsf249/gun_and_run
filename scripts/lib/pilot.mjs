/** A player for the real game: the balance bots decide, but everything goes through touches on the canvas. */
import { build } from 'vite';
import { FAST_FRAME_MS, arrive, check, place, readSave, root, tap } from './browser.mjs';

/** For `openPage`: puts `window.pilot` into the page. */
export async function buildPilot() {
  const result = await build({
    root,
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    build: { write: false, lib: { entry: 'tools/balance/pilot.ts', name: 'pilot', formats: ['iife'] } },
  });
  return `${result[0].output[0].code}\nwindow.pilot = pilot;\n`;
}

/** Plays the run on screen to its end, cards included. */
async function drive(page, skill, seed) {
  await page.evaluate(
    async ([skill, seed, frameMs]) => {
      const scene = window.__game.scene.getScene('Run');
      const { run } = scene;
      const bot = window.pilot.createBot({ skill }, seed);
      const canvas = document.querySelector('canvas');
      const box = canvas.getBoundingClientRect();
      const perPixel = 720 / box.width;
      const y = box.top + box.height * 0.9;
      const middle = box.left + box.width / 2;
      let x = middle;
      const touch = (type, atX, atY) => {
        const finger = new Touch({ identifier: 1, target: canvas, clientX: atX, clientY: atY, pageX: atX, pageY: atY });
        const on = type === 'touchend' ? [] : [finger];
        canvas.dispatchEvent(new TouchEvent(type, { touches: on, targetTouches: on, changedTouches: [finger], bubbles: true, cancelable: true }));
      };
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      const rest = async (ms) => {
        for (const until = performance.now() + ms; performance.now() < until; ) await frame();
      };
      let down = false;
      const lift = () => {
        if (down) touch('touchend', x, y);
        down = false;
      };
      const steer = (goal) => {
        if (x < box.left + 30 || x > box.right - 30) lift();
        if (!down) {
          x = middle;
          touch('touchstart', x, y);
          down = true;
        }
        x += (goal - scene.steering.targetX) / 1.25 / perPixel;
        x = Math.min(box.right - 2, Math.max(box.left + 2, x));
        touch('touchmove', x, y);
      };
      const until = performance.now() + 240_000;
      for (let i = 0; !(scene.phase === 'over' && scene.panelInMs === null); i++) {
        if (performance.now() > until) throw new Error(`Stuck in ${run.mode.id} ${run.mode.stage}: ${scene.phase}, ${Math.round(run.timeMs)} ms`);
        if (scene.phase === 'playing') {
          if (i % 2 === 0) steer(bot.steer(run));
          // Most frames are played without being drawn: drawing is what takes time here.
          scene.play(frameMs);
          if (i % 10 === 0) await frame();
          continue;
        }
        lift();
        if (scene.phase === 'draft' && scene.panelInMs === null && run.cards !== null) {
          // The cards fly in first, and take no taps while they do.
          await rest(700);
          const cards = scene.children.list.filter((o) => o.type === 'Container' && o.input?.enabled && o.height > 180);
          const card = cards[bot.pickCard(run)];
          if (card === undefined) throw new Error('A draft without cards');
          const at = [box.left + card.x / perPixel, box.top + card.y / perPixel];
          touch('touchstart', ...at);
          await frame();
          touch('touchend', ...at);
        }
        await frame();
      }
      lift();
    },
    [skill, seed, FAST_FRAME_MS],
  );
}

/** Drives the run on screen, taps away what it opened, and checks everything the save should say about it. */
export async function playRun(page, before, skill, seed) {
  await arrive(page, 'Run');
  await drive(page, skill, seed);
  const { result, unlocks, bestBefore } = await page.evaluate(() => {
    const { run, outcome } = window.__game.scene.getScene('Run');
    return { result: run.result, unlocks: outcome.unlocks, bestBefore: outcome.bestBefore };
  });
  for (let left = unlocks.length; left > 0; left--) {
    await page.waitForTimeout(600);
    await tap(page, left > 1 ? 'What else?' : 'Nice!');
  }
  await page.waitForTimeout(700);
  const after = await readSave(page);
  const words = `${result.mode} ${result.stage ?? ''} ${result.won ? 'won' : 'lost'}`;
  check(after.scrap === (before?.scrap ?? 0) + result.scrap, `${words}: scrap ${before?.scrap} + ${result.scrap} became ${after.scrap}`);
  const cleared = before?.cleared ?? 0;
  const first = result.won && result.stage === cleared + 1;
  check(after.cleared === (first ? cleared + 1 : cleared), `${words}: ${cleared} stages beaten became ${after.cleared}`);
  check(unlocks.length > 0 === first, `${words}: opened ${JSON.stringify(unlocks)}`);
  if (result.mode === 'campaign') {
    if (result.won) check(after.bests.stageMs[result.stage] === Math.round(Math.min(bestBefore ?? Infinity, result.timeMs)), `${words}: best time ${after.bests.stageMs[result.stage]}`);
    else if (result.stage === cleared + 1) check(Math.abs(after.bests.closest - Math.max(before?.bests.closest ?? 0, result.reached)) < 1e-9, `${words}: closest ${after.bests.closest}`);
  } else {
    check(after.bests[result.mode] === Math.max(before.bests[result.mode], result.score), `${words}: best ${after.bests[result.mode]}, scored ${result.score}`);
  }
  return { result, save: after, unlocks };
}

/** Of the next levels of one car's tracks, or of the shared ones. */
const cheapestLevel = (page, save, shared) =>
  page.evaluate(
    ([save, shared]) => {
      const { CAR_TRACKS, SHARED_TRACKS, priceOf } = window.pilot;
      const levels = shared ? save.sharedLevels : (save.carLevels[save.car] ?? {});
      return Math.min(...(shared ? SHARED_TRACKS : CAR_TRACKS).map((track) => priceOf(track, levels[track] ?? 0) ?? 1e9));
    },
    [save, shared],
  );

/** In the garage: buys whatever is cheapest until nothing can be paid any more. */
export async function buyUpgrades(page) {
  await tap(page, 'Upgrades', 2);
  await arrive(page, 'Upgrades');
  let bought = 0;
  for (const shared of [false, true]) {
    await tap(page, shared ? 'Squad' : 'Car');
    for (;;) {
      const save = await readSave(page);
      const cheapest = await cheapestLevel(page, save, shared);
      if (cheapest > save.scrap) break;
      await tap(page, String(cheapest));
      const now = await readSave(page);
      check(now.scrap === save.scrap - cheapest, `Buying for ${cheapest} left ${now.scrap} of ${save.scrap}`);
      bought += 1;
    }
  }
  await tap(page, 'ui_back');
  await arrive(page, 'Garage');
  return bought;
}

/** In the garage: turns to the newest car. */
export async function takeNewestCar(page) {
  const { cleared } = await readSave(page);
  const wanted = await page.evaluate((stage) => window.pilot.unlockedBefore(stage).cars.at(-1), cleared + 1);
  for (let i = 0; i < 6; i++) {
    if ((await readSave(page)).car === wanted) break;
    await tap(page, 'ui_back');
  }
  check((await readSave(page)).car === wanted, `Could not choose the ${wanted}`);
  // Locked ones can be looked at too, so be sure that this is the one on show.
  check((await place(page, 'Locked')) === null, `The ${wanted} is locked`);
}

/** Leaves the summary or a menu for the garage. */
export async function goToGarage(page) {
  await tap(page, 'Garage', 2);
  await arrive(page, 'Garage');
}

/** From the garage into a run of this mode. */
export async function startMode(page, tab) {
  await tap(page, tab);
  await tap(page, 'Drive', 2);
}
