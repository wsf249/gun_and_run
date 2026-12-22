import { describe, expect, it } from 'vitest';
import { isAssistedRun, parseDebugParams } from '../../src/debug/debugParams';

describe('debug links', () => {
  it('reads every parameter', () => {
    const p = parseDebugParams(
      '?play=1&debug=1&seed=42&t=2:50&char=ranger&weapon=shotgun&powers=lightning:3,thorns&god=1',
    );
    expect(p).toEqual({
      skipToRun: true,
      overlay: true,
      seed: 42,
      startMs: 170_000,
      characterId: 'ranger',
      weaponId: 'shotgun',
      powers: new Map([
        ['lightning', 3],
        ['thorns', 1],
      ]),
      godMode: true,
    });
    expect(parseDebugParams('?t=90').startMs).toBe(90_000);
  });

  it('ignores anything invalid', () => {
    const none = parseDebugParams('');
    expect(
      parseDebugParams(
        '?play=yes&debug&seed=-1&t=99:99&char=toString&weapon=&god=true' +
          '&powers=lightning:9,lightning:x,lightning:0,thorns:1.5,constructor:1,:,thorns:1:2',
      ),
    ).toEqual(none);
    for (const bad of ['t=301', 't=1e9', 't=-5', 't=NaN', 'seed=1.5', 'seed=99999999999', 'seed=x']) {
      expect(parseDebugParams(`?${bad}`)).toEqual(none);
    }
  });

  it('only a head start, powers or god mode count as assisted', () => {
    const assisted = (q: string): boolean => isAssistedRun(parseDebugParams(q));
    expect(['?t=5', '?powers=thorns', '?god=1'].map(assisted)).toEqual([true, true, true]);
    expect(['', '?play=1&seed=3&char=ranger&debug=1'].map(assisted)).toEqual([false, false]);
  });
});
