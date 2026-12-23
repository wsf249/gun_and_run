import { describe, expect, it } from 'vitest';
import { ALL_CAR_IDS } from '../../src/sim/content/cars';
import type { RunEvent } from '../../src/sim/run/events';
import { cuesFor, noteAt, rollMs } from '../../src/sound/cues';
import type { Play } from '../../src/sound/Mixer';
import { RunSounds } from '../../src/sound/RunSounds';
import { playRun } from '../../tools/balance/play';
import { stageMode } from '../../src/sim/modes/campaign';
import { emptyRun, play } from '../helpers/runHelpers';

const line = (index: number, weak: boolean): RunEvent => ({ type: 'barricadeBroken', index, cost: 3, x: 0, weak });

describe('what events sound like', () => {
  it('climbs with everyone who joins, and lasts as long as the number rolls', () => {
    const few = cuesFor({ type: 'soldiersGained', count: 3, cause: 'gate' });
    const many = cuesFor({ type: 'soldiersGained', count: 40, cause: 'gate' });
    const top = (cues: readonly Play[]): number => Math.max(...cues.map(({ pitch = 1 }) => pitch));
    expect(many.map(({ pitch }) => pitch)).toEqual([...many.map(({ pitch }) => pitch!)].sort((a, b) => a - b));
    expect(top(many)).toBeGreaterThan(top(few) * 2);
    for (const [cues, count] of [[few, 3], [many, 40]] as const) expect(cues.at(-1)!.delayMs!).toBeLessThan(rollMs(count));
    expect(rollMs(60)).toBeLessThan(700);
  });

  it('rises with every barricade, with a chime for the gap', () => {
    const pitches = Array.from({ length: 15 }, (_, i) => cuesFor(line(i, true))[0]!.pitch!);
    expect(pitches).toEqual([...pitches].sort((a, b) => a - b));
    expect(pitches.at(-1)!).toBeGreaterThan(pitches[0]! * 3);
    expect(cuesFor(line(3, true)).map(({ sound }) => sound)).toContain('chime');
    expect(cuesFor(line(3, false)).map(({ sound }) => sound)).not.toContain('chime');
  });

  it('keeps to one scale', () => {
    expect([noteAt(0), noteAt(5), noteAt(10), noteAt(-3)]).toEqual([1, 2, 4, 1]);
  });

  it('gives every car its own gun', () => {
    const guns = ALL_CAR_IDS.map((car) => {
      const run = emptyRun({ car, squad: 0 });
      const heard: Play[] = [];
      const sounds = new RunSounds(run, (cue) => heard.push(cue));
      play(run, 1500);
      sounds.update();
      return heard[0]!.sound;
    });
    expect(new Set(guns).size).toBe(ALL_CAR_IDS.length);
  });

  it('sounds the alarm once until the car has recovered', () => {
    const run = emptyRun({ squad: 0 });
    const heard: string[] = [];
    const sounds = new RunSounds(run, ({ sound }) => heard.push(sound));
    const alarms = (health: number): number => {
      run.car.health = health;
      sounds.update();
      return heard.filter((sound) => sound === 'low_health').length;
    };
    expect([100, 25, 20, 35, 25, 60, 25].map(alarms)).toEqual([0, 1, 1, 1, 1, 1, 2]);
  });

  it('never changes a run it listens to', () => {
    const options = { mode: stageMode(7), squad: 30 } as const;
    let sounds: RunSounds | null = null;
    const heard = playRun(5, { ...options, onStep: (run) => (sounds ??= new RunSounds(run, () => {})).update(), onEvent: (event) => sounds!.hear(event) });
    expect(heard.result).toEqual(playRun(5, options).result);
  });
});
