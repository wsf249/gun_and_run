import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ALL_BOSS_IDS } from '../../src/sim/content/enemies';
import { stageMode } from '../../src/sim/modes/campaign';
import type { RunEvent } from '../../src/sim/run/events';
import { emptyRun } from '../helpers/runHelpers';

const settings = { vibration: true, chatter: true };
vi.mock('../../src/save/session', () => ({ getSettings: () => settings }));
const { Haptics } = await import('../../src/view/haptics');
const { Radio } = await import('../../src/view/run/Radio');
const { Lessons } = await import('../../src/view/run/Lessons');
const { RADIO_LINES } = await import('../../src/view/run/radioLines');

const gate = (amount: number): RunEvent => ({ type: 'gatePassed', id: 1, side: 'left', value: { op: 'add', amount }, x: 0, before: 1, after: 2, overflow: 0 });

describe('vibration', () => {
  const vibrate = vi.fn();
  beforeEach(() => {
    vibrate.mockClear();
    settings.vibration = true;
    vi.stubGlobal('navigator', { vibrate });
  });
  afterEach(() => void vi.unstubAllGlobals());

  it('never hums, even with raiders at the car', () => {
    const haptics = new Haptics();
    let shaken = 0;
    vibrate.mockImplementation((ms: number) => (shaken += ms));
    for (let i = 0; i < 600; i++) {
      haptics.hear({ type: 'carHit', damage: 3, cause: 'pack' });
      haptics.update(1000 / 60);
    }
    expect(vibrate.mock.calls.length).toBeGreaterThan(5);
    expect(shaken).toBeLessThan(1000);
  });

  it('lets something bigger through, and nothing at all once switched off', () => {
    const haptics = new Haptics();
    haptics.hear({ type: 'carHit', damage: 3, cause: 'pack' });
    haptics.hear({ type: 'runEnded', reason: 'wrecked' });
    expect(vibrate).toHaveBeenCalledTimes(2);
    settings.vibration = false;
    new Haptics().hear({ type: 'carHit', damage: 3, cause: 'pack' });
    expect(vibrate).toHaveBeenCalledTimes(2);
  });
});

describe('the radio', () => {
  const board = { said: [] as string[], say(words: string): void { this.said.push(words); }, showHint(): void {}, endHint(): void {} };
  const quiet = { speaksWithin: () => false };
  beforeEach(() => {
    board.said = [];
    settings.chatter = true;
  });
  const wait = (radio: InstanceType<typeof Radio>, ms: number): void => {
    for (let t = 0; t < ms; t += 50) radio.update(50);
  };

  it('has several short lines for everything', () => {
    for (const lines of Object.values(RADIO_LINES)) {
      expect(new Set(lines).size).toBeGreaterThanOrEqual(3);
      for (const line of lines) expect(line.length).toBeLessThanOrEqual(46);
    }
    for (const id of ALL_BOSS_IDS) expect(RADIO_LINES[id].length).toBeGreaterThan(2);
  });

  it('never says the same thing twice running, not even in the next run', () => {
    let last = '';
    for (let i = 0; i < 40; i++) {
      wait(new Radio(emptyRun(), board, quiet), 1500);
      expect(board.said.at(-1)).not.toBe(last);
      last = board.said.at(-1)!;
    }
  });

  it('speaks up for big gates and danger, and leaves a pause after each line', () => {
    const run = emptyRun();
    const radio = new Radio(run, board, quiet);
    wait(radio, 1000);
    radio.hear(gate(30));
    wait(radio, 1000);
    expect(board.said).toHaveLength(1);
    wait(radio, 8000);
    radio.hear(gate(3));
    wait(radio, 1000);
    expect(board.said).toHaveLength(1);
    radio.hear(gate(30));
    wait(radio, 1000);
    expect(RADIO_LINES.soldiers).toContain(board.said[1]);
    wait(radio, 8000);
    run.car.health = 10;
    wait(radio, 1000);
    expect(RADIO_LINES.danger).toContain(board.said[2]);
  });

  it('waits while something is about to strike, and keeps quiet if that takes long', () => {
    const run = emptyRun();
    const radio = new Radio(run, board, quiet);
    run.warnings.lane(1, 0, 60, 500, 0.5);
    wait(radio, 2000);
    expect(board.said).toHaveLength(0);
    run.warnings.clear();
    wait(radio, 100);
    expect(board.said).toHaveLength(1);
    wait(radio, 30_000);
    radio.hear(gate(30));
    run.warnings.lane(1, 0, 60, 500, 0.5);
    wait(radio, 8000);
    run.warnings.clear();
    wait(radio, 1000);
    expect(board.said).toHaveLength(1);
  });

  it('says nothing when switched off, or during the first lessons', () => {
    settings.chatter = false;
    wait(new Radio(emptyRun(), board, quiet), 1500);
    settings.chatter = true;
    const run = emptyRun({ mode: stageMode(1) });
    const lessons = new Lessons(run, board);
    lessons.update();
    wait(new Radio(run, board, lessons), 1500);
    expect(board.said).toHaveLength(0);
    lessons.skip();
    wait(new Radio(run, board, new Lessons(emptyRun({ mode: { ...stageMode(2), lessons: [] } }), board)), 1500);
    expect(board.said).toHaveLength(1);
  });
});

describe('the first lessons', () => {
  const said: string[] = [];
  const board = { showHint: (words: string): void => void said.push(words), endHint(): void {} };
  const start = (): readonly [ReturnType<typeof emptyRun>, InstanceType<typeof Lessons>] => {
    said.length = 0;
    const run = emptyRun({ mode: { ...stageMode(1), beats: [], stream: null, meetings: [] } });
    return [run, new Lessons(run, board)];
  };
  const drive = (run: ReturnType<typeof emptyRun>, lessons: InstanceType<typeof Lessons>, ms: number, targetX: number): void => {
    for (let t = 0; t < ms; t += 1000 / 60) {
      run.step(1000 / 60, { targetX });
      lessons.update();
    }
  };

  it('keep asking to steer until it has been done, and then go on', () => {
    const [run, lessons] = start();
    drive(run, lessons, 5000, 0);
    expect(said).toEqual(['Drag to steer']);
    expect(lessons.speaksWithin(0)).toBe(true);
    drive(run, lessons, 1500, 200);
    expect(said).toEqual(['Drag to steer', 'Pick the green gate']);
  });

  it('leave out what went by in the meantime', () => {
    const [run, lessons] = start();
    drive(run, lessons, 7000, 0);
    lessons.hear(gate(9));
    drive(run, lessons, 1000, 200);
    expect(said).toEqual(['Drag to steer']);
    drive(run, lessons, 2000, 200);
    expect(said).toEqual(['Drag to steer', 'Shoot red gates green']);
  });
});
