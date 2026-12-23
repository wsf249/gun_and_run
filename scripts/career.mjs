/**
 * Plays whole campaigns through the real screens, by touch and several times faster than normal:
 * from the first launch to the end, buying upgrades, changing cars, with sprints and endless runs
 * in between. Fails on any error, stuck run, wrong save, unlock or best. `npm run career -- 2 1.3`
 * plays two at once with skill 1.3 (1 is the average player, 2 an expert). Takes minutes. Needs
 * `npm run build` first and Playwright installed globally (NODE_PATH).
 */
import { arrive, check, openGame, readSave, tap } from './lib/browser.mjs';
import { buildPilot, buyUpgrades, goToGarage, playRun, startMode, takeNewestCar } from './lib/pilot.mjs';

const [players = '2', skillRaw = '1.3'] = process.argv.slice(2);
const skill = Number(skillRaw);
/** Nobody should need more, and the script has to end. */
const MOST_TRIES = 15;

const { errors, launch, openPage, close } = await openGame();
const pilot = await buildPilot();

/** Different on every run of the script would make failures impossible to repeat. */
const dice = (seed) => `{ let s = ${seed}; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }`;

async function play(number) {
  const page = await openPage(await launch(), 'quality=0', `${dice(number)}\n${pilot}`);
  let save = null;
  let run = 0;
  let car = 'rustbucket';
  const tries = [];
  const next = async () => {
    run += 1;
    const done = await playRun(page, save, skill, number * 1000 + run);
    save = done.save;
    return done;
  };
  for (let stage = 1; stage <= 10; stage++) {
    for (let tried = 1; ; tried++) {
      const { result, unlocks } = await next();
      check(result.stage === stage, `Played stage ${result.stage} instead of ${stage}`);
      console.log(`player ${number}, stage ${stage} in the ${car}: ${result.won ? 'won' : `lost at ${Math.round(result.reached * 100)}%`}, +${result.scrap}`);
      if (!result.won) {
        check(tried < MOST_TRIES, `Stage ${stage} lost ${tried} times`);
        if (tried % 2 === 1) {
          await tap(page, 'Try again', 2);
          continue;
        }
      } else tries.push(tried);
      await goToGarage(page);
      const opened = unlocks.map(({ id }) => id);
      for (const [mode, tab] of [['sprint', 'Sprint'], ['endless', 'Endless']]) {
        if (!opened.includes(mode)) continue;
        await startMode(page, tab);
        await next();
        await goToGarage(page);
      }
      await buyUpgrades(page);
      await takeNewestCar(page);
      ({ car } = await readSave(page));
      if (save.mode !== 'campaign') await tap(page, 'Campaign');
      if (result.won && stage === 10) break;
      // What a page keeps has to survive being closed.
      if (result.won && stage % 3 === 0) {
        const kept = JSON.stringify(await readSave(page));
        await page.reload();
        await arrive(page, 'Garage');
        check(JSON.stringify(await readSave(page)) === kept, 'Reloading changed the save');
      }
      save = await readSave(page);
      await tap(page, 'Drive', 2);
      if (result.won) break;
    }
  }
  save = await readSave(page);
  await startMode(page, 'Endless');
  await next();
  await goToGarage(page);
  await startMode(page, 'Sprint');
  await next();
  check(save.cleared === 10 && save.bests.endless > 0 && save.bests.sprint > 0, `Unfinished: ${JSON.stringify(save)}`);
  console.log(`player ${number} is done after ${run} runs; tries ${tries.join(' ')}; endless ${save.bests.endless} m, sprint ${save.bests.sprint}`);
}

try {
  await Promise.all(Array.from({ length: Number(players) }, (_, i) => play(i + 1).catch((e) => void errors.push(`player ${i + 1}: ${e.message}`))));
} finally {
  await close();
}
if (errors.length > 0) {
  console.error(`Career test failed:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log('Career test passed.');
