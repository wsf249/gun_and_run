import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { META_CAP } from '../../src/game/meta/caps';
import {
  globalUpgradeCost,
  tryDecrementCharacter,
  tryDecrementGlobal,
  tryDecrementWeapon,
  tryIncrementCharacter,
  tryIncrementGlobal,
  tryIncrementWeapon,
} from '../../src/game/meta/purchases';
import {
  META_SCHEMA_VERSION,
  META_STORAGE_KEY,
  createDefaultMeta,
  loadMeta,
  recordSprintScore,
  saveMeta,
} from '../../src/game/meta/save';
import { RunEarnings } from '../../src/game/run/RunEarnings';

const store = new Map<string, string>();
const setItem = vi.fn((key: string, value: string) => void store.set(key, value));

beforeEach(() => {
  store.clear();
  setItem.mockClear();
  vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem });
});
afterEach(() => vi.unstubAllGlobals());

const load = (raw: string) => {
  store.set(META_STORAGE_KEY, raw);
  return loadMeta();
};

describe('save', () => {
  it('round-trips', () => {
    const meta = createDefaultMeta();
    meta.souls = 900;
    tryIncrementCharacter('maxHealthPurchases', meta, 'ranger');
    tryIncrementWeapon('piercePurchases', meta, 'shotgun');
    expect(saveMeta(meta)).toBe(true);
    expect(loadMeta()).toEqual(meta);
  });

  it.each([
    '',
    '{',
    'null',
    '[]',
    '42',
    '"text"',
    '{"souls":"lots","character":7,"weapon":null,"global":[]}',
    '{"souls":-5,"character":{"starter":"x"},"global":{"rerollPurchases":{}}}',
  ])('damaged data loads as an empty save: %s', (raw) => {
    expect(load(raw)).toEqual(createDefaultMeta());
  });

  it('keeps everything from saves made before sprints existed', () => {
    const meta = load('{"schemaVersion":2,"souls":321,"character":{"ranger":{"maxHealthPurchases":2}}}');
    expect(meta.souls).toBe(321);
    expect(meta.character.ranger?.maxHealthPurchases).toBe(2);
    expect(meta.sprint).toEqual({ bestScore: 0 });
  });

  it('records only better sprint scores and leaves the rest of the save alone', () => {
    load('{"souls":50}');
    expect(recordSprintScore(900)).toEqual({ best: 900, isNewBest: true });
    expect(recordSprintScore(900)).toEqual({ best: 900, isNewBest: false });
    expect(recordSprintScore(400)).toEqual({ best: 900, isNewBest: false });
    expect(loadMeta()).toMatchObject({ souls: 50, sprint: { bestScore: 900 } });
    expect(load('{"sprint":{"bestScore":"x"}}').sprint.bestScore).toBe(0);
    expect(load('{"sprint":{"bestScore":1e99}}').sprint.bestScore).toBe(999_999);
  });

  it('clamps levels, ignores unknown ids and survives absurd numbers', () => {
    const meta = load(
      '{"souls":1e999,"character":{"starter":{"defensePurchases":99},"ghost":{}},"weapon":{"shotgun":{"piercePurchases":-3}}}',
    );
    expect(Number.isSafeInteger(meta.souls)).toBe(true);
    expect(meta.character.starter?.defensePurchases).toBe(META_CAP.characterStat);
    expect(Object.keys(meta.character)).toEqual(['starter']);
    expect(meta.weapon.shotgun?.piercePurchases).toBe(0);
  });

  it('migrates the old dollar fields', () => {
    const meta = load('{"schemaVersion":1,"dollars":321,"global":{"dollarIncomePurchases":4}}');
    expect(meta).toMatchObject({
      schemaVersion: META_SCHEMA_VERSION,
      souls: 321,
      global: { soulIncomePurchases: 4 },
    });
  });

  it('a full or blocked storage never throws', () => {
    setItem.mockImplementationOnce(() => {
      throw new Error('QuotaExceededError');
    });
    expect(saveMeta(createDefaultMeta())).toBe(false);
  });
});

describe('purchases', () => {
  it('costs grow per level and refunds return exactly what was paid', () => {
    const meta = createDefaultMeta();
    meta.souls = 100_000;
    const spends = [
      () => tryIncrementGlobal('bossDamagePurchases', meta),
      () => tryIncrementCharacter('critChancePurchases', meta, 'starter'),
      () => tryIncrementWeapon('damagePurchases', meta, 'burst_smg'),
    ];
    const refunds = [
      () => tryDecrementGlobal('bossDamagePurchases', meta),
      () => tryDecrementCharacter('critChancePurchases', meta, 'starter'),
      () => tryDecrementWeapon('damagePurchases', meta, 'burst_smg'),
    ];
    for (let track = 0; track < spends.length; track++) {
      const balances = [meta.souls];
      while (spends[track]!()) balances.push(meta.souls);
      expect(balances).toHaveLength(11);
      for (let i = balances.length - 2; i >= 0; i--) {
        expect(refunds[track]!()).toBe(true);
        expect(meta.souls).toBe(balances[i]);
      }
      expect(refunds[track]!()).toBe(false);
    }
  });

  it('uses base × 1.48^level and refuses without enough Souls', () => {
    const meta = createDefaultMeta();
    meta.souls = 73;
    expect(globalUpgradeCost('rerollPurchases', meta)).toBe(30);
    expect(tryIncrementGlobal('rerollPurchases', meta)).toBe(true);
    expect(globalUpgradeCost('rerollPurchases', meta)).toBe(44);
    expect(tryIncrementGlobal('rerollPurchases', meta)).toBe(false);
    expect(meta.souls).toBe(43);
  });
});

describe('RunEarnings', () => {
  it('kills do not touch storage; banking writes once', () => {
    const earnings = new RunEarnings(10, 1.5, true);
    for (let i = 0; i < 100; i++) earnings.earn(2);
    expect(earnings.souls).toBe(310);
    expect(setItem).not.toHaveBeenCalled();
    earnings.bank();
    earnings.bank();
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(loadMeta().souls).toBe(300);
  });

  it('adds to the save instead of overwriting it', () => {
    const earnings = new RunEarnings(0, 1, true);
    earnings.earn(5);
    load('{"souls":70,"global":{"revivePurchases":1}}');
    earnings.bank();
    expect(loadMeta()).toMatchObject({ souls: 75, global: { revivePurchases: 1 } });
  });

  it('keeps earnings to retry when a write fails', () => {
    const earnings = new RunEarnings(0, 1, true);
    earnings.earn(5);
    setItem.mockImplementationOnce(() => {
      throw new Error('blocked');
    });
    earnings.bank();
    earnings.bank();
    expect(loadMeta().souls).toBe(5);
  });

  it('assisted debug runs never write', () => {
    const earnings = new RunEarnings(0, 1, false);
    expect(earnings.earn(25)).toBe(25);
    earnings.bank();
    expect(setItem).not.toHaveBeenCalled();
  });
});
