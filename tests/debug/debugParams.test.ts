import { describe, expect, it } from 'vitest';
import { isAssistedRun, parseDebugParams } from '../../src/debug/debugParams';

describe('debug links', () => {
  it('reads every parameter', () => {
    const p = parseDebugParams(
      '?play=1&debug=1&seed=42&t=2:50&char=ranger&weapon=shotgun&powers=lightning:3,thorns&god=1&look=dusk&gallery=1',
    );
    expect(p).toEqual({
      skipTo: 'legacy',
      overlay: true,
      seed: 42,
      startMs: 170_000,
      characterId: 'ranger',
      weaponId: 'shotgun',
      powers: new Map([
        ['lightning', 3],
        ['thorns', 1],
      ]),
      sprintPowers: new Map(),
      car: null,
      slots: null,
      squad: null,
      godMode: true,
      look: 'dusk',
      gallery: true,
    });
    expect(parseDebugParams('?t=90').startMs).toBe(90_000);
  });

  it('reads sprint links', () => {
    const p = parseDebugParams('?play=sprint&t=45&squad=40&powers=tesla_coil:3,recruiter&god=1');
    expect(p).toMatchObject({ skipTo: 'sprint', startMs: 45_000, squad: 40, godMode: true });
    expect([...p.sprintPowers]).toEqual([
      ['tesla_coil', 3],
      ['recruiter', 1],
    ]);
    expect(p.powers.size).toBe(0);
  });

  it('reads practice links with a car and more slots', () => {
    const p = parseDebugParams('?play=practice&car=nomad&slots=5&squad=80');
    expect(p).toMatchObject({ skipTo: 'practice', car: 'nomad', slots: 5, squad: 80 });
  });

  it('ignores anything invalid', () => {
    const none = parseDebugParams('');
    expect(
      parseDebugParams(
        '?play=yes&debug&seed=-1&t=99:99&char=toString&weapon=&god=true' +
          '&powers=lightning:9,lightning:x,lightning:0,thorns:1.5,constructor:1,:,thorns:1:2',
      ),
    ).toEqual(none);
    for (const bad of ['t=301', 'squad=81', 'car=tank', 'car=toString', 'slots=0', 'slots=6', 'slots=x', 'squad=-1', 'squad=x', 'play=other', 'powers=tesla_coil:4', 't=1e9', 't=-5', 't=NaN', 'seed=1.5', 'seed=99999999999', 'seed=x', 'look=noon', 'gallery=yes']) {
      expect(parseDebugParams(`?${bad}`)).toEqual(none);
    }
  });

  it('only a head start, powers or god mode count as assisted', () => {
    const assisted = (q: string): boolean => isAssistedRun(parseDebugParams(q));
    expect(['?t=5', '?powers=thorns', '?powers=recruiter', '?squad=9', '?god=1', '?car=mule', '?slots=5', '?play=practice'].every(assisted)).toBe(true);
    expect(['', '?play=1&seed=3&char=ranger&debug=1', '?play=sprint&seed=3&look=night'].some(assisted)).toBe(false);
  });
});
