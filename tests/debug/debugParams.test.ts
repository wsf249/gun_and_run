import { describe, expect, it } from 'vitest';
import { isAssistedRun, parseDebugParams } from '../../src/debug/debugParams';

describe('debug links', () => {
  it('reads every parameter', () => {
    const p = parseDebugParams(
      '?play=1&debug=1&seed=42&t=2:50&char=ranger&weapon=shotgun&powers=lightning:3,thorns&god=1&look=dusk&gallery=1',
    );
    expect(p).toEqual({
      skipTo: 'legacy',
      stage: null,
      boss: null,
      enemy: null,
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

  it('reads stage and endless links with a car and more slots', () => {
    const p = parseDebugParams('?play=stage&stage=7&car=nomad&slots=5&squad=80');
    expect(p).toMatchObject({ skipTo: 'campaign', stage: 7, car: 'nomad', slots: 5, squad: 80 });
    expect(parseDebugParams('?play=endless').skipTo).toBe('endless');
  });

  it('goes straight to a boss or an enemy, with or without a mode', () => {
    expect(parseDebugParams('?boss=hive')).toMatchObject({ skipTo: 'campaign', boss: 'hive', stage: null });
    expect(parseDebugParams('?enemy=bomber&play=endless')).toMatchObject({ skipTo: 'endless', enemy: 'bomber' });
  });

  it('ignores anything invalid', () => {
    const none = parseDebugParams('');
    expect(
      parseDebugParams(
        '?play=yes&debug&seed=-1&t=99:99&char=toString&weapon=&god=true' +
          '&powers=lightning:9,lightning:x,lightning:0,thorns:1.5,constructor:1,:,thorns:1:2',
      ),
    ).toEqual(none);
    for (const bad of ['t=301', 'squad=81', 'car=tank', 'car=toString', 'slots=0', 'slots=6', 'slots=x', 'squad=-1', 'squad=x', 'play=other', 'powers=tesla_coil:4', 't=1e9', 't=-5', 't=NaN', 'seed=1.5', 'seed=99999999999', 'seed=x', 'look=noon', 'stage=0', 'stage=11', 'stage=2.5', 'boss=king', 'enemy=raider', 'play=constructor', 'gallery=yes']) {
      expect(parseDebugParams(`?${bad}`)).toEqual(none);
    }
  });

  it('only a head start, powers or god mode count as assisted', () => {
    const assisted = (q: string): boolean => isAssistedRun(parseDebugParams(q));
    expect(['?t=5', '?powers=thorns', '?powers=recruiter', '?squad=9', '?god=1', '?car=mule', '?slots=5', '?boss=plow', '?enemy=rammer', '?play=stage&stage=3'].every(assisted)).toBe(true);
    expect(['', '?play=1&seed=3&char=ranger&debug=1', '?play=sprint&seed=3&look=night', '?play=endless'].some(assisted)).toBe(false);
  });
});
