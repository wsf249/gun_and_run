import { describe, expect, it } from 'vitest';
import { NO_CAR_LEVELS, priceOf } from '../../src/sim/content/upgrades';
import { STAGES } from '../../src/sim/modes/campaign';
import type { ModeConfig } from '../../src/sim/modes/types';
import type { RunResult } from '../../src/sim/run/Run';
import { NO_SUPPLIES, SUPPLY_PRICES, priceOfSupplies, type Supplies } from '../../src/sim/content/supplies';
import { RunBank, sellSupplies } from '../../src/save/RunBank';
import { NEW_SAVE, readSave, type SaveData } from '../../src/save/SaveData';
import { OLD_SAVE_GIFT, OLD_SAVE_KEY, SAVE_KEY, SaveStore, type Storage } from '../../src/save/SaveStore';
import { bank, buy, canBuyAny, carLevels, carsToSell, finishRun, levelOf, nextStage, refund, refundAll, scrapIn, sellsFor, stageThatOpens, unlockedIn, type Upgrade } from '../../src/save/progress';
import { saveAt } from '../../src/save/session';

class FakeStorage implements Storage {
  readonly items = new Map<string, string>();
  writes = 0;
  refuses = false;
  constructor(entries: Record<string, string> = {}) {
    for (const [key, value] of Object.entries(entries)) this.items.set(key, value);
  }
  getItem(key: string): string | null {
    if (this.refuses) throw new Error('denied');
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.refuses) throw new Error('denied');
    this.writes += 1;
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
}

const result = (change: Partial<RunResult>): RunResult => ({
  mode: 'campaign',
  stage: 1,
  reason: 'wrecked',
  won: false,
  timeMs: 90_000,
  distance: 900,
  score: 900,
  scrap: 50,
  reached: 0.5,
  bossLeft: null,
  linesBroken: 0,
  squadPeak: 20,
  stats: { damage: {}, killsByKind: {}, kills: 0, cratesBroken: 0, vehiclesDestroyed: 0, bossesBeaten: 0, soldiersLost: 0 },
  ...change,
});
const finish = (save: SaveData, change: Partial<RunResult>): ReturnType<typeof finishRun> => finishRun(save, result(change), save.bests);

describe('reading a save', () => {
  it('returns what was written', () => {
    const save: SaveData = { ...saveAt(7), scrap: 321, giftToExplain: 0 };
    expect(readSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
  });

  it.each([null, undefined, 4, 'save', [], {}, { version: 9 }, { bests: null, settings: 3, carLevels: [] }])('makes a new save of %j', (raw) => {
    expect(readSave(raw)).toEqual(NEW_SAVE);
  });

  it('keeps the good parts of a damaged one', () => {
    const read = readSave({
      version: 1,
      scrap: -5,
      cleared: 99,
      car: 'tank',
      mode: 'constructor',
      carLevels: { mule: { weapon: 40, armor: '3', speed: 1.7 }, tank: { weapon: 1 }, skitter: null },
      sharedLevels: { rerolls: Infinity, start_squad: 2 },
      bests: { sprint: NaN, endless: 1e12, stageMs: { 1: 60_000, 2: 'x', 50: 3 }, closest: 7 },
      settings: { sound: 3, shake: 'no', leftHanded: true },
    });
    expect(read).toMatchObject({ scrap: 0, cleared: 10, car: 'rustbucket', mode: 'campaign', started: true });
    expect(read.carLevels).toEqual({ mule: { ...NO_CAR_LEVELS, weapon: 5, speed: 1 }, skitter: NO_CAR_LEVELS });
    expect(read.sharedLevels).toMatchObject({ rerolls: 0, start_squad: 2 });
    expect(read.bests).toEqual({ sprint: 0, endless: 999_999, stageMs: { 1: 60_000 }, closest: 1 });
    expect(read.settings).toMatchObject({ sound: 1, shake: true, leftHanded: true });
  });

  it('never selects a car or mode that is still locked', () => {
    expect(readSave({ ...NEW_SAVE, cleared: 1, car: 'nomad', mode: 'endless' })).toMatchObject({ car: 'rustbucket', mode: 'campaign' });
    expect(readSave({ ...NEW_SAVE, cleared: 5, car: 'mule', mode: 'endless' })).toMatchObject({ car: 'mule', mode: 'endless' });
  });
});

describe('the store', () => {
  it('writes every change, and nothing when nothing changed', () => {
    const storage = new FakeStorage();
    const store = new SaveStore(storage);
    expect([store.data, storage.writes]).toEqual([NEW_SAVE, 0]);
    store.update((save) => ({ ...save, scrap: 12 }));
    store.update((save) => save);
    expect(storage.writes).toBe(1);
    expect(new SaveStore(storage).data.scrap).toBe(12);
  });

  it('survives text that is not JSON', () => {
    expect(new SaveStore(new FakeStorage({ [SAVE_KEY]: '{"scrap":' })).data).toEqual(NEW_SAVE);
  });

  it('swaps an old save for a gift, once', () => {
    const storage = new FakeStorage({ [OLD_SAVE_KEY]: '{"souls":900}' });
    const store = new SaveStore(storage);
    expect(store.data).toMatchObject({ scrap: OLD_SAVE_GIFT, giftToExplain: OLD_SAVE_GIFT, started: true, cleared: 0 });
    expect(storage.items.has(OLD_SAVE_KEY)).toBe(false);
    store.update((save) => ({ ...save, scrap: 0, giftToExplain: 0 }));
    expect(new SaveStore(storage).data.scrap).toBe(0);
  });

  it('plays on in memory when the browser keeps nothing', () => {
    const storage = new FakeStorage();
    storage.refuses = true;
    const store = new SaveStore(storage);
    expect(store.isKept).toBe(false);
    store.update((save) => ({ ...save, scrap: 5 }));
    expect(store.data.scrap).toBe(5);
    storage.refuses = false;
    store.update((save) => ({ ...save, scrap: 6 }));
    expect(store.isKept).toBe(true);
  });

  it('starts over but keeps the settings', () => {
    const store = new SaveStore(new FakeStorage(), { ...saveAt(8), settings: { ...NEW_SAVE.settings, leftHanded: true } });
    store.reset();
    expect(store.data).toEqual({ ...NEW_SAVE, started: true, settings: { ...NEW_SAVE.settings, leftHanded: true } });
  });
});

describe('two open tabs', () => {
  const weapon: Upgrade = { car: 'rustbucket', track: 'weapon' };
  const open = (): readonly [FakeStorage, SaveStore, SaveStore] => {
    const storage = new FakeStorage({ [SAVE_KEY]: JSON.stringify({ ...saveAt(3), scrap: 100 }) });
    return [storage, new SaveStore(storage), new SaveStore(storage)];
  };

  it('add up instead of overwriting each other', () => {
    const [storage, a, b] = open();
    a.update((save) => ({ ...save, scrap: save.scrap + 40 }));
    b.update((save) => buy(save, weapon));
    b.update((save) => finish(save, { stage: 3, won: true, reason: 'finished' }).save);
    a.update((save) => ({ ...save, settings: { ...save.settings, shake: false } }));
    const { data } = new SaveStore(storage);
    expect(data).toMatchObject({ scrap: 140 - priceOf('weapon', 0)!, cleared: 3, settings: { shake: false } });
    expect(levelOf(data, weapon)).toBe(1);
  });

  it('never spend the same scrap twice', () => {
    const [, a, b] = open();
    for (let i = 0; i < 3; i++) {
      a.update((save) => buy(save, weapon));
      b.update((save) => buy(save, weapon));
    }
    expect(a.data.scrap).toBeGreaterThanOrEqual(0);
    a.refresh();
    expect(a.data).toEqual(b.data);
  });

  it('keep the better of two scores', () => {
    const [, a, b] = open();
    const run = { scrap: 0, metres: 0, mode: { id: 'sprint' } as ModeConfig, result: result({ mode: 'sprint', stage: null, score: 3000 }) };
    const slow = new RunBank(a, run);
    new RunBank(b, { ...run, result: result({ mode: 'sprint', stage: null, score: 9000 }) }).finish();
    slow.finish();
    expect(a.data.bests.sprint).toBe(9000);
  });

  it('say so once when the other one has changed something', () => {
    const [storage, a, b] = open();
    expect(a.refresh()).toBe(false);
    b.update((save) => ({ ...save, scrap: 7 }));
    expect([a.refresh(), a.data.scrap, a.refresh()]).toEqual([true, 7, false]);
    storage.items.set(SAVE_KEY, '{"scrap":');
    expect([a.refresh(), a.data.scrap]).toEqual([false, 7]);
    storage.items.delete(SAVE_KEY);
    expect([a.refresh(), a.data.scrap]).toEqual([false, 7]);
  });

  it('do not lose what one of them could not write', () => {
    const [storage, a] = open();
    storage.refuses = true;
    a.update((save) => ({ ...save, scrap: 500 }));
    storage.refuses = false;
    a.update((save) => ({ ...save, scrap: save.scrap + 1 }));
    expect(new SaveStore(storage).data.scrap).toBe(501);
  });
});

describe('buying upgrades', () => {
  const weapon: Upgrade = { car: 'rustbucket', track: 'weapon' };
  const rich: SaveData = { ...NEW_SAVE, scrap: 5000 };

  it('takes the price, and a refund gives back every bit of it', () => {
    let save = rich;
    for (let i = 0; i < 7; i++) save = buy(save, weapon);
    expect(levelOf(save, weapon)).toBe(5);
    expect(carLevels(save, 'mule').weapon).toBe(0);
    for (let i = 0; i < 7; i++) save = refund(save, weapon);
    expect([save.scrap, levelOf(save, weapon)]).toEqual([5000, 0]);
  });

  it('does nothing without the scrap', () => {
    const poor: SaveData = { ...NEW_SAVE, scrap: priceOf('weapon', 0)! - 1 };
    expect(buy(poor, weapon)).toBe(poor);
    expect(canBuyAny({ ...NEW_SAVE, scrap: 5 }, 'rustbucket')).toBe(false);
    expect(canBuyAny(poor, 'rustbucket')).toBe(true);
  });

  it('knows which other cars have parts to sell, and for how much', () => {
    const start: SaveData = { ...NEW_SAVE, cleared: 4, scrap: 1000 };
    expect(carsToSell(start, 'mule')).toEqual([]);
    const some = buy(start, { car: 'rustbucket', track: 'speed' });
    const more = buy(buy(some, { car: 'skitter', track: 'weapon' }), { car: 'skitter', track: 'weapon' });
    expect(carsToSell(more, 'mule')).toEqual(['skitter', 'rustbucket']);
    expect(carsToSell(more, 'rustbucket')).toEqual(['skitter']);
    expect(carsToSell(more, null)).toHaveLength(2);
    expect(refundAll(more, 'skitter').scrap - more.scrap).toBe(scrapIn(more, 'skitter'));
  });

  it('keeps shared tracks for every car', () => {
    const save = buy(rich, { car: null, track: 'rerolls' });
    expect(save.sharedLevels.rerolls).toBe(1);
    expect(save.carLevels).toEqual({});
  });
});

describe('the store before a run', () => {
  const basket: Supplies = { ...NO_SUPPLIES, start_power: 'recruiter', order: 'plating', rerolls: true };
  const price = priceOfSupplies(basket);
  const open: SaveData = { ...NEW_SAVE, cleared: 5, scrap: price };

  it('takes the price of everything at once, and only for what this car can use', () => {
    const store = new SaveStore(null, { ...open, scrap: price + 7 });
    expect([sellSupplies(store, 'mule', basket), store.data.scrap]).toEqual([basket, 7]);
    const alone = new SaveStore(null, { ...open, cleared: 8 });
    expect(sellSupplies(alone, 'nomad', basket).start_power).toBeNull();
    expect(alone.data.scrap).toBe(SUPPLY_PRICES.start_power);
  });

  it('sells all of it or nothing, and nothing changes for an empty basket', () => {
    const store = new SaveStore(null, { ...open, scrap: price - 1 });
    const { data } = store;
    expect(sellSupplies(store, 'mule', basket)).toBe(NO_SUPPLIES);
    expect(sellSupplies(store, 'mule', NO_SUPPLIES)).toBe(NO_SUPPLIES);
    expect(store.data).toBe(data);
  });

  it('never sells the same scrap to two tabs', () => {
    const storage = new FakeStorage({ [SAVE_KEY]: JSON.stringify(open) });
    const [a, b] = [new SaveStore(storage), new SaveStore(storage)];
    expect([sellSupplies(a, 'mule', basket), sellSupplies(b, 'mule', basket)]).toEqual([basket, NO_SUPPLIES]);
    expect(new SaveStore(storage).data.scrap).toBe(0);
  });

  it('is closed until stage 5 is beaten, and for sprints', () => {
    const early = { ...open, cleared: 4 };
    expect([sellsFor(early, 'campaign'), sellsFor(open, 'campaign'), sellsFor(open, 'endless'), sellsFor(open, 'sprint')]).toEqual([false, true, true, false]);
    expect(sellSupplies(new SaveStore(null, early), 'mule', basket)).toBe(NO_SUPPLIES);
    expect(stageThatOpens('store', 'store')).toBe(5);
  });
});

describe('finishing a run', () => {
  it('opens the next stage and its unlocks on the first win only', () => {
    const first = finish(NEW_SAVE, { won: true, reason: 'finished' });
    expect(first.outcome).toMatchObject({ unlocks: STAGES[0]!.unlocks, isBest: true, bestBefore: null });
    expect(first.save).toMatchObject({ cleared: 1, started: true });
    expect(nextStage(first.save)).toBe(2);
    expect(unlockedIn(first.save).modes).toContain('sprint');
    const again = finish(first.save, { won: true, reason: 'finished', timeMs: 95_000 });
    expect(again.outcome).toMatchObject({ unlocks: [], isBest: false, bestBefore: 90_000 });
    expect(again.save.cleared).toBe(1);
    expect(again.save.bests.stageMs).toEqual({ 1: 90_000 });
  });

  it('remembers how close the next stage came, until it is beaten', () => {
    let { save } = finish(NEW_SAVE, { reached: 0.6 });
    ({ save } = finish(save, { reached: 0.3 }));
    expect(save.bests.closest).toBe(0.6);
    ({ save } = finish(save, { won: true, reason: 'finished' }));
    expect(save.bests.closest).toBe(0);
    ({ save } = finish(save, { stage: 1, reached: 0.9 }));
    expect(save.bests.closest).toBe(0);
  });

  it('knows which stage opens what', () => {
    expect([stageThatOpens('car', 'mule'), stageThatOpens('mode', 'endless'), stageThatOpens('power', 'emp_pulse')]).toEqual([4, 5, 10]);
  });
});

describe('the scrap of a run', () => {
  const run = (mode: string): { scrap: number; metres: number; mode: ModeConfig; result: RunResult | null } => ({ scrap: 10, metres: 200, mode: { id: mode } as ModeConfig, result: null });

  it('is paid once, however often it is banked', () => {
    const store = new SaveStore(null);
    const playing = run('campaign');
    const pay = new RunBank(store, playing);
    pay.keep();
    pay.keep();
    playing.scrap = 25;
    pay.keep();
    playing.scrap = 80;
    playing.result = result({ won: true, reason: 'finished', scrap: 80 });
    pay.finish();
    expect(store.data).toMatchObject({ scrap: 80, cleared: 1 });
  });

  it('stays when the player quits, and the first run is over then', () => {
    const store = new SaveStore(null);
    new RunBank(store, run('campaign')).quit();
    expect(store.data).toMatchObject({ scrap: 10, started: true });
  });

  it('still calls an endless run a best after part of it was banked', () => {
    const store = new SaveStore(null);
    const playing = run('endless');
    const pay = new RunBank(store, playing);
    pay.keep();
    expect(store.data.bests.endless).toBe(200);
    playing.metres = 700;
    playing.scrap = 40;
    playing.result = result({ mode: 'endless', stage: null, score: 700 });
    expect(pay.finish()).toMatchObject({ isBest: true, bestBefore: null });
    expect(store.data.bests.endless).toBe(700);
    expect(bank(store.data, 0, 'endless', 100).bests.endless).toBe(700);
  });
});
