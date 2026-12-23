import { describe, expect, it } from 'vitest';
import { isDebugSession, parseDebugParams } from '../../src/debug/debugParams';

describe('debug links', () => {
  it('reads every parameter', () => {
    const p = parseDebugParams(
      '?play=stage&stage=7&boss=hive&enemy=bomber&save=stage4&debug=1&seed=42&t=2:50&powers=tesla_coil:3,recruiter&car=nomad&slots=5&squad=80&god=1&look=dusk&quality=1&gallery=1',
    );
    expect(p).toEqual({
      play: 'campaign',
      stage: 7,
      boss: 'hive',
      enemy: 'bomber',
      save: 4,
      overlay: true,
      seed: 42,
      startMs: 170_000,
      powers: new Map([
        ['tesla_coil', 3],
        ['recruiter', 1],
      ]),
      car: 'nomad',
      slots: 5,
      squad: 80,
      godMode: true,
      look: 'dusk',
      quality: 1,
      gallery: 'art',
    });
    expect(parseDebugParams('?t=90').startMs).toBe(90_000);
  });

  it('knows every mode and every kind of save', () => {
    expect(['sprint', 'stage', 'endless'].map((mode) => parseDebugParams(`?play=${mode}`).play)).toEqual(['sprint', 'campaign', 'endless']);
    expect(['new', 'stage1', 'stage10', 'done'].map((save) => parseDebugParams(`?save=${save}`).save)).toEqual([0, 1, 10, 11]);
  });

  it('goes straight to a boss or an enemy, with or without a mode', () => {
    expect(parseDebugParams('?boss=hive')).toMatchObject({ play: 'campaign', boss: 'hive', stage: null });
    expect(parseDebugParams('?enemy=bomber&play=endless')).toMatchObject({ play: 'endless', enemy: 'bomber' });
  });

  it('ignores anything invalid', () => {
    const none = parseDebugParams('');
    const bad = [
      'play=yes', 'play=1', 'play=constructor', 'debug', 'seed=-1', 'seed=1.5', 'seed=99999999999', 'seed=x', 't=99:99', 't=301', 't=1e9', 't=-5', 't=NaN',
      'god=true', 'powers=tesla_coil:4,recruiter:x,recruiter:0,plating:1.5,constructor:1,:,plating:1:2', 'squad=91', 'squad=-1', 'squad=x', 'car=tank', 'car=toString',
      'slots=0', 'slots=6', 'slots=x', 'look=noon', 'quality=4', 'quality=best', 'stage=0', 'stage=11', 'stage=2.5', 'boss=king', 'enemy=raider', 'gallery=yes', 'save=stage0', 'save=stage11', 'save=7', 'save=stage',
    ];
    for (const query of bad) expect(parseDebugParams(`?${query}`), query).toEqual(none);
  });

  it('that skip ahead or change a run keep away from the save', () => {
    const apart = (q: string): boolean => isDebugSession(parseDebugParams(q));
    expect(['?t=5', '?powers=recruiter', '?squad=9', '?god=1', '?car=mule', '?slots=5', '?boss=plow', '?enemy=rammer', '?stage=3', '?play=sprint', '?save=stage7', '?save=new'].every(apart)).toBe(true);
    expect(['', '?seed=3&look=night&quality=2&debug=1', '?gallery=1'].some(apart)).toBe(false);
  });
});
